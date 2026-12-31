import { randomUUID } from 'node:crypto';
import { query, withTransaction } from '@/lib/db';
import { parseOrder } from '@/modules/orders/mapper';
import { buildOrderMail, MailError, sendTransactionalMail, type MailKind } from './mail';

let working = false;
let started = false;

export async function processTransactionalEmail() {
  if (working || process.env.EMAIL_DELIVERY_ENABLED !== 'true' || !process.env.RESEND_API_KEY) return;
  working = true;
  try {
    // Resend retains idempotency keys 24 hours. Never blindly resend an ambiguous
    // old attempt; mark it for manual reconciliation before the window expires.
    await query(`UPDATE transactional_email_outbox SET status='failed', last_error='review_idempotency_window',
      claim_token=NULL, lease_until=NULL, request_body=NULL
      WHERE status IN ('pending','sending') AND first_attempt_at < NOW() - INTERVAL '20 hours'
        AND (lease_until IS NULL OR lease_until < NOW())`);
    const claim = randomUUID();
    const claimed = await query(`WITH candidate AS (
      SELECT id FROM transactional_email_outbox WHERE
        (status='pending' AND next_attempt_at <= NOW()) OR (status='sending' AND lease_until < NOW())
      ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
    ) UPDATE transactional_email_outbox m SET status='sending', claim_token=$1,
      lease_until=NOW()+INTERVAL '2 minutes', attempts=attempts+1
      FROM candidate WHERE m.id=candidate.id RETURNING m.*`, [claim]);
    const job = claimed.rows[0];
    if (!job) return;
    const kind = job.kind as MailKind;
    try {
      const row = (await query('SELECT * FROM orders WHERE id=$1', [job.order_id])).rows[0];
      const stale = !row || row.payment_status !== 'approved' ||
        ['cancelled','refunded'].includes(row.status) ||
        (kind === 'shipped' && (row.status !== 'shipped' || row.tracking_number !== job.tracking_number || row.tracking_carrier !== job.tracking_carrier)) ||
        (kind === 'delivered' && row.status !== 'delivered');
      if (stale) {
        await query("UPDATE transactional_email_outbox SET status='skipped', request_body=NULL, last_error='order_state_changed', claim_token=NULL, lease_until=NULL WHERE id=$1 AND claim_token=$2", [job.id, claim]);
        return;
      }
      const body = job.request_body || JSON.stringify(buildOrderMail(kind, await parseOrder(row),
        row.checkout_provider ? 'COP' : 'USD'));
      // Persist the exact payload before sending, so retries retain the same key AND body.
      const saved = await query(`UPDATE transactional_email_outbox SET request_body=$3,
        first_attempt_at=COALESCE(first_attempt_at,NOW())
        WHERE id=$1 AND claim_token=$2 RETURNING id`, [job.id, claim, body]);
      if (!saved.rowCount) return;
      const providerId = await sendTransactionalMail(body, job.event_key);
      await withTransaction(async client => {
        // Match checkout/admin lock order (order first, outbox second).
        await client.query('SELECT id FROM orders WHERE id=$1 FOR UPDATE', [job.order_id]);
        const done = await client.query(`UPDATE transactional_email_outbox
          SET status='accepted', provider_id=$3, accepted_at=NOW(), request_body=NULL,
              claim_token=NULL, lease_until=NULL, last_error=NULL
          WHERE id=$1 AND claim_token=$2 RETURNING id`, [job.id, claim, providerId]);
        if (!done.rowCount) return;
        if (kind === 'payment_confirmed') await client.query(
          'UPDATE orders SET confirmation_sent_at=NOW() WHERE id=$1', [job.order_id]);
        if (kind === 'shipped') await client.query(
          'UPDATE orders SET tracking_notified_at=NOW() WHERE id=$1 AND tracking_number IS NOT DISTINCT FROM $2 AND tracking_carrier IS NOT DISTINCT FROM $3',
          [job.order_id, job.tracking_number, job.tracking_carrier]);
      });
    } catch (error) {
      const known = error instanceof MailError;
      const retry = !known || error.retryable;
      const delay = Math.min(3600, 60 * 2 ** Math.min(job.attempts - 1, 6));
      const code = known ? error.code : 'processing_error';
      await query(`UPDATE transactional_email_outbox SET status=$3, last_error=$4,
        next_attempt_at=NOW()+($5::int * INTERVAL '1 second'), claim_token=NULL, lease_until=NULL,
        request_body=CASE WHEN $3='failed' THEN NULL ELSE request_body END
        WHERE id=$1 AND claim_token=$2`,
        [job.id, claim, retry ? 'pending' : 'failed', code, delay]);
      console.warn('Transactional email attempt failed', { jobId: job.id, code });
    }
  } catch {
    console.warn('Transactional email worker unavailable; queued jobs retained');
  } finally { working = false; }
}

// Reuses the existing always-on Render web service: no paid cron or worker.
// Database leases protect against multiple server processes.
export function startTransactionalEmailWorker() {
  if (started || process.env.EMAIL_DELIVERY_ENABLED !== 'true' || !process.env.RESEND_API_KEY) return;
  started = true;
  const timer = setInterval(() => { void processTransactionalEmail(); }, 15000);
  timer.unref();
  void processTransactionalEmail();
}
