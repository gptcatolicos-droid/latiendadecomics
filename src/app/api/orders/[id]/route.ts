import { NextRequest, NextResponse } from 'next/server';
import { query, ensureInit, withTransaction } from '@/lib/db';
import { getAdminSessionFromRequest, requireAdmin } from '@/lib/auth';
import { parseOrder } from '@/modules/orders/mapper';
import { hashPublicToken } from '@/modules/orders/service';
import { z } from 'zod';

const updateSchema = z.object({
  status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']).optional(),
  tracking_number: z.string().trim().max(120).optional(),
  tracking_carrier: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(5_000).nullable().optional(),
}).strict();

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  await ensureInit();
  const isAdmin = Boolean(await getAdminSessionFromRequest(req));
  const token = new URL(req.url).searchParams.get('token');
  if (!isAdmin && (!token || token.length < 32 || token.length > 200)) {
    return NextResponse.json({ success: false, error: 'No autorizado' }, { status: 401 });
  }

  const r = isAdmin
    ? await query('SELECT * FROM orders WHERE id = $1 OR order_number = $1', [params.id])
    : await query('SELECT * FROM orders WHERE id = $1 AND public_token_hash = $2', [params.id, hashPublicToken(token!)]);
  if (!r.rows.length) return NextResponse.json({ success: false, error: 'Pedido no encontrado' }, { status: 404 });
  const order = await parseOrder(r.rows[0]);
  if (isAdmin) {
    const emails = await query(`SELECT kind, status, last_error, created_at, accepted_at
      FROM transactional_email_outbox WHERE order_id=$1 ORDER BY id DESC LIMIT 20`, [order.id]);
    return NextResponse.json({ success: true, data: { ...order, email_notifications: emails.rows } }, { headers: { 'Cache-Control': 'no-store' } });
  }

  return NextResponse.json({
    success: true,
    data: {
      order_number: order.order_number,
      status: order.status,
      payment_status: order.payment_status,
      items: order.items.map(item => ({
        product_title: item.product_title,
        quantity: item.quantity,
        price_usd: item.price_usd,
        is_preventa: item.is_preventa,
        preventa_amount_paid: item.preventa_amount_paid,
      })),
      shipping_usd: order.shipping_usd,
      shipping_cop: order.shipping_cop,
      discount_usd: order.discount_usd,
      total_usd: order.total_usd,
      shipping_zone: order.shipping_zone,
    },
  }, { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin(req);
  if (auth) return auth;
  await ensureInit();

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: 'Actualización inválida' }, { status: 400 });
  }
  const { status, tracking_number, tracking_carrier, notes } = parsed.data;

  return withTransaction(async client => {
  const r = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [params.id]);
  if (!r.rows.length) return NextResponse.json({ success: false, error: 'Pedido no encontrado' }, { status: 404 });

  const updates: string[] = ['updated_at = NOW()'];
  const vals: any[] = [];
  let idx = 1;

  if (status) { updates.push(`status = $${idx++}`); vals.push(status); }
  if (notes !== undefined) { updates.push(`notes = $${idx++}`); vals.push(notes); }

  if (tracking_number) {
    const carrier = tracking_carrier || r.rows[0].tracking_carrier || 'USPS';
    if (tracking_number !== r.rows[0].tracking_number || carrier !== r.rows[0].tracking_carrier) {
      updates.push(`tracking_number = $${idx++}`, `tracking_carrier = $${idx++}`, 'tracking_notified_at = NULL');
      vals.push(tracking_number, carrier);
    }
    if (!status && r.rows[0].status !== 'shipped' && r.rows[0].status !== 'delivered') {
      updates.push(`status = $${idx++}`); vals.push('shipped');
    }
  }
  await client.query(`UPDATE orders SET ${updates.join(', ')} WHERE id = $${idx}`, [...vals, params.id]);
  if (tracking_number) {
    // An explicit save can queue a historical, unnotified guide, but not a bulk backfill.
    await client.query(`INSERT INTO transactional_email_outbox (order_id,event_key,kind,tracking_number,tracking_carrier)
      SELECT id,'shipped/'||id||'/'||md5(jsonb_build_array(tracking_number,tracking_carrier)::text),'shipped',tracking_number,tracking_carrier
      FROM orders WHERE id=$1 AND payment_status='approved' AND status='shipped'
        AND NULLIF(BTRIM(tracking_number),'') IS NOT NULL AND tracking_notified_at IS NULL
      ON CONFLICT(event_key) DO NOTHING`, [params.id]);
    const email = await client.query(`SELECT m.status FROM transactional_email_outbox m JOIN orders o ON o.id=m.order_id
      WHERE m.order_id=$1 AND m.kind='shipped' AND m.tracking_number IS NOT DISTINCT FROM o.tracking_number
        AND m.tracking_carrier IS NOT DISTINCT FROM o.tracking_carrier ORDER BY m.id DESC LIMIT 1`, [params.id]);
    return NextResponse.json({success:true,email_status:email.rows[0]?.status || 'not_queued'});
  }
  return NextResponse.json({ success: true });
  });
}
