import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildOrderMail, sendTransactionalMail, MailError } from '@/modules/notifications/mail';
import type { Order } from '@/types';
import { readFileSync } from 'node:fs';

const order = {
  id: 'test-123', order_number: 'LTC-TEST-1', customer: { name: '<script>alert(1)</script>', email: 'customer@example.org', country: 'CO' },
  items: [{ product_title: 'Cómic <Especial>', quantity: 2, is_preventa: false }],
  total_cop: 89900, total_usd: 22.5, tracking_number: 'GUIA-123', tracking_carrier: 'Transportadora',
} as Order;

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('transactional email', () => {
  it('uses the corporate address, escapes customer data and displays only the charged currency', () => {
    vi.stubEnv('TRANSACTIONAL_FROM_EMAIL','superpoder@latiendadecomics.com');
    vi.stubEnv('TRANSACTIONAL_REPLY_TO_EMAIL','superpoder@latiendadecomics.com');
    const msg = buildOrderMail('payment_confirmed', order, 'COP');
    expect(msg.from).toContain('superpoder@latiendadecomics.com');
    expect(msg.reply_to).toBe('superpoder@latiendadecomics.com');
    expect(msg.to).toEqual(['customer@example.org']);
    expect(msg.html).toContain('&lt;script&gt;');
    expect(msg.html).not.toContain('<script>');
    expect(msg.text).toContain('COP');
    expect(msg.text).not.toContain('US$');
    expect(msg.text).toContain('/mis-pedidos');
  });
  it('contains tracking, customer delivery and administrator templates', () => {
    vi.stubEnv('ADMIN_NOTIFY_EMAIL','admin@example.org');
    expect(buildOrderMail('shipped',order,'COP').text).toContain('GUIA-123');
    expect(buildOrderMail('delivered',order,'COP').subject).toContain('entregado');
    const admin = buildOrderMail('admin_paid',order,'USD');
    expect(admin.to).toEqual(['admin@example.org']);
    expect(admin.text).toContain('US$ 22.50');
    expect(admin.text).toContain('/admin/pedidos/test-123');
    expect(admin.text).not.toContain(order.customer.email);
  });
  it('validates sender addresses', () => {
    vi.stubEnv('TRANSACTIONAL_FROM_EMAIL','invalid@example.org\nBcc: extra@example.org');
    expect(() => buildOrderMail('payment_confirmed',order,'COP')).toThrow('invalid_mail_address');
  });
  it('requires a provider message id and sends the idempotency header', async () => {
    vi.stubEnv('RESEND_API_KEY','fake-test-key');
    const mock = vi.fn().mockResolvedValue(new Response(JSON.stringify({id:'message-id'}),{status:200}));
    vi.stubGlobal('fetch',mock);
    expect(await sendTransactionalMail('{}','paid/test-123')).toBe('message-id');
    expect(mock.mock.calls[0][1].headers['Idempotency-Key']).toBe('paid/test-123');
  });
  it.each([401, 403, 422, 429, 500])('treats HTTP %s as failure, not accepted', async (status) => {
    vi.stubEnv('RESEND_API_KEY','fake-test-key');
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('{}',{status})));
    await expect(sendTransactionalMail('{}','paid/test-123')).rejects.toMatchObject({
      code:'resend_http_'+status, retryable:status===429||status>=500
    });
  });
  it('keeps an ambiguous success without a provider id retryable', async () => {
    vi.stubEnv('RESEND_API_KEY','fake-test-key');
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('{}',{status:200})));
    await expect(sendTransactionalMail('{}','paid/test-123')).rejects.toBeInstanceOf(MailError);
  });
  it('queues only new, verified payment transitions and deduplicates events in SQL', () => {
    const migration = readFileSync('migrations/014_transactional_email_outbox.sql','utf8');
    expect(migration).toContain("OLD.payment_status IS DISTINCT FROM 'approved'");
    expect(migration).toContain('event_key TEXT NOT NULL UNIQUE');
    expect(migration).toContain('ON CONFLICT (event_key) DO NOTHING');
  });
});
