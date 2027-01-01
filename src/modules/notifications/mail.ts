import type { Order } from '@/types';

export type MailKind = 'payment_confirmed' | 'admin_paid' | 'shipped' | 'delivered';
export const STORE_EMAIL = 'superpoder@latiendadecomics.com';
export type MailMessage = { from: string; to: string[]; reply_to: string; subject: string; html: string; text: string };

function escapeHtml(value: unknown) {
  return String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
}
function validEmail(value: string) {
  return /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(value) && value.length <= 254;
}
function siteUrl() {
  const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://latiendadecomics.com');
  if (site.protocol !== 'https:' && site.hostname !== 'localhost') throw new Error('invalid_site_url');
  return site.origin;
}
function paidTotal(order: Order, currency: 'USD' | 'COP') {
  return currency === 'COP'
    ? '$' + order.total_cop.toLocaleString('es-CO') + ' COP'
    : 'US$ ' + order.total_usd.toFixed(2);
}

export function buildOrderMail(kind: MailKind, order: Order, currency: 'USD' | 'COP'): MailMessage {
  const sender = process.env.TRANSACTIONAL_FROM_EMAIL || STORE_EMAIL;
  const reply = process.env.TRANSACTIONAL_REPLY_TO_EMAIL || STORE_EMAIL;
  const to = kind === 'admin_paid' ? (process.env.ADMIN_NOTIFY_EMAIL || reply) : order.customer.email;
  if (![sender, reply, to].every(validEmail)) throw new Error('invalid_mail_address');
  const site = siteUrl();
  const total = paidTotal(order, currency);
  const reference = order.order_number.replace(/[\r\n]/g, '');
  const titles = {
    payment_confirmed: '¡Pago confirmado!',
    admin_paid: 'Nueva venta pagada',
    shipped: '¡Tu pedido está en camino!',
    delivered: '¡Tu pedido ha sido entregado!',
  };
  const messages = {
    payment_confirmed: 'Hemos confirmado el pago de tu pedido. Ahora lo estamos preparando.',
    admin_paid: 'Se confirmó un nuevo pago. Revisa el pedido en el panel administrativo.',
    shipped: 'Tu pedido fue despachado. Consulta el número de guía a continuación.',
    delivered: 'Gracias por comprar en La Tienda de Cómics. Si tienes alguna pregunta sobre tu pedido, escríbenos.',
  };
  const heading = titles[kind];
  const intro = messages[kind];
  const greeting = kind === 'admin_paid' ? 'Equipo de La Tienda de Cómics:' : 'Hola ' + order.customer.name + ':';
  const items = kind === 'payment_confirmed' ? order.items.map(item =>
    item.product_title + ' × ' + item.quantity + (item.is_preventa ? ' (preventa)' : '')
  ) : [];
  const details = [
    'Pedido: ' + reference,
    ...items,
    ...(kind === 'payment_confirmed' || kind === 'admin_paid' ? ['Total confirmado: ' + total] : []),
    ...(kind === 'shipped' ? ['Transportista: ' + (order.tracking_carrier || 'Sin especificar'), 'Guía: ' + order.tracking_number] : []),
  ];
  const href = site + (kind === 'admin_paid' ? '/admin/pedidos/' + encodeURIComponent(order.id) : '/mis-pedidos');
  const cta = kind === 'admin_paid' ? 'Ver pedido en administración' : 'Consultar mi pedido';
  return {
    from: 'La Tienda de Cómics <' + sender + '>',
    to: [to], reply_to: reply,
    subject: heading + ' · ' + reference + ' · La Tienda de Cómics',
    text: [greeting, intro, ...details, cta + ': ' + href, 'Si necesitas ayuda, responde a este correo o escríbenos a ' + reply].join('\n\n'),
    html: `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif;color:#181818">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f5f5"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:white;border-radius:12px;overflow:hidden">
<tr><td align="center" style="background:#121212;padding:28px;color:white;font-size:23px;font-weight:bold">
<img src="${escapeHtml(site)}/logo.webp" width="64" height="64" alt="" style="display:block;margin:0 auto 12px">La Tienda de <span style="color:#ff4949">Cómics</span></td></tr>
<tr><td style="padding:28px"><h1 style="font-size:25px;margin:0 0 20px">${escapeHtml(heading)}</h1>
<p style="font-size:15px;line-height:1.55">${escapeHtml(greeting)}</p><p style="font-size:15px;line-height:1.55">${escapeHtml(intro)}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="10" style="background:#f6f6f6;border-radius:8px;margin:20px 0">
${details.map(detail => '<tr><td style="font-size:14px;border-bottom:1px solid #e7e7e7">' + escapeHtml(detail) + '</td></tr>').join('')}
</table><p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;background:#cc0000;padding:13px 20px;color:white;border-radius:8px;text-decoration:none;font-weight:bold">${cta}</a></p>
<p style="font-size:14px;color:#555;line-height:1.6">¿Necesitas ayuda? Responde directamente a este correo o escribe a <a href="mailto:${escapeHtml(reply)}">${escapeHtml(reply)}</a>.</p>
</td></tr><tr><td align="center" style="padding:20px;border-top:1px solid #eee;color:#666;font-size:12px">La Tienda de Cómics · Colombia</td></tr>
</table></td></tr></table></body></html>`,
  };
}

export class MailError extends Error {
  constructor(public code: string, public retryable: boolean) { super(code); }
}

// REST API provides idempotency independently of the installed SDK version.
// Do not log request bodies, recipient addresses, or API keys.
export async function sendTransactionalMail(body: string, key: string): Promise<string> {
  if (!process.env.RESEND_API_KEY) throw new MailError('not_configured', false);
  let res: Response;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body, cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
  } catch { throw new MailError('network_or_timeout', true); }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const retryable = res.status === 429 || res.status >= 500 || res.status === 408 ||
      (res.status === 409 && data.name === 'concurrent_idempotent_requests');
    throw new MailError('resend_http_' + res.status, retryable);
  }
  const data = await res.json().catch(() => ({}));
  if (typeof data.id !== 'string' || !data.id) throw new MailError('missing_provider_id', true);
  return data.id;
}
