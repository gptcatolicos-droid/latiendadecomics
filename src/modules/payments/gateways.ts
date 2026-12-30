import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { query } from "@/lib/db";
import { sendOrderConfirmation } from "@/lib/email";
import { parseOrder } from "@/modules/orders/mapper";
import { applyMercadoPagoPayment, type VerifiedPayment } from "./service";

export const site = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.latiendadecomics.com"
).replace(/\/$/, "");
export function options() {
  const e = process.env;
  return {
    bold: Boolean(
      e.BOLD_ENABLED === "true" && e.BOLD_IDENTITY_KEY && e.BOLD_SECRET_KEY,
    ),
    mercadopago: Boolean(e.MP_ACCESS_TOKEN && e.MP_WEBHOOK_SECRET),
    paypal: Boolean(e.PAYPAL_CLIENT_ID && e.PAYPAL_CLIENT_SECRET),
  };
}
export function boldCheckout(id: string, total: number, token: string) {
  const orderId = "LTC-" + id;
  const amount = String(total);
  return {
    orderId,
    amount,
    currency: "COP",
    apiKey: process.env.BOLD_IDENTITY_KEY,
    integritySignature: createHash("sha256")
      .update(orderId + amount + "COP" + process.env.BOLD_SECRET_KEY)
      .digest("hex"),
    description: "La Tienda de Comics",
    redirectionUrl:
      site + "/confirmacion/" + id + "?token=" + encodeURIComponent(token),
  };
}
export function boldSigned(body: Buffer, signature: string) {
  const secret = process.env.BOLD_SECRET_KEY;
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  return timingSafeEqual(
    createHmac("sha256", secret).update(body.toString("base64")).digest(),
    Buffer.from(signature, "hex"),
  );
}
export async function settle(payment: VerifiedPayment) {
  const key = createHash("sha256")
    .update(JSON.stringify(payment))
    .digest("hex");
  const event = await query(
    `INSERT INTO payment_webhook_events(provider,event_key,external_id,payload_hash)
 VALUES($1,$2,$3,$2) ON CONFLICT(provider,event_key) DO UPDATE SET status='processing'
 WHERE payment_webhook_events.status IN ('failed','processing') RETURNING id`,
    [payment.provider, key, payment.id],
  );
  if (!event.rowCount) return;
  const id = event.rows[0].id;
  try {
    const result = await applyMercadoPagoPayment(payment, id);
    if (result.sendConfirmation && result.order) {
      try {
        await sendOrderConfirmation(await parseOrder(result.order));
      } catch {
        await query("UPDATE orders SET confirmation_sent_at=NULL WHERE id=$1", [
          result.order.id,
        ]);
        throw Error("mail");
      }
    }
  } catch {
    await query(
      "UPDATE payment_webhook_events SET status='failed' WHERE id=$1",
      [id],
    );
    throw Error("settlement");
  }
}

const paypalBase =
  process.env.PAYPAL_MODE === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
async function paypal(path: string, body?: unknown, requestId?: string) {
  const auth = Buffer.from(
    process.env.PAYPAL_CLIENT_ID + ":" + process.env.PAYPAL_CLIENT_SECRET,
  ).toString("base64");
  const token = await fetch(paypalBase + "/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + auth,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!token.ok) throw Error("paypal_token");
  const r = await fetch(paypalBase + "/v2/checkout/orders" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + (await token.json()).access_token,
      "Content-Type": "application/json",
      ...(requestId ? { "PayPal-Request-Id": requestId } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("paypal_order");
  return r.json();
}
export async function createPaypal(id: string, total: number, token: string) {
  const result = await paypal(
    "",
    {
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: id,
          custom_id: id,
          invoice_id: "LTC-" + id,
          amount: { currency_code: "USD", value: total.toFixed(2) },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            shipping_preference: "NO_SHIPPING",
            user_action: "PAY_NOW",
            return_url:
              site +
              "/api/payments/paypal?id=" +
              id +
              "&access=" +
              encodeURIComponent(token),
            cancel_url: site + "/checkout?status=cancelled",
          },
        },
      },
    },
    id,
  );
  const href = result.links?.find((l: { rel: string }) =>
    ["approve", "payer-action"].includes(l.rel),
  )?.href;
  if (
    !result.id ||
    !href ||
    !/^https:\/\/(www\.)?(sandbox\.)?paypal\.com\//.test(href)
  )
    throw Error("paypal_link");
  await query("UPDATE orders SET checkout_external_id=$1 WHERE id=$2", [
    result.id,
    id,
  ]);
  return href;
}
export async function capturePaypal(order: any) {
  const path = "/" + encodeURIComponent(order.checkout_external_id);
  let result = await paypal(path);
  const unit = result.purchase_units?.[0];
  if (
    result.id !== order.checkout_external_id ||
    result.purchase_units?.length !== 1 ||
    unit?.reference_id !== order.id ||
    unit.amount?.currency_code !== "USD" ||
    Number(unit.amount.value) !== Number(order.total_usd)
  )
    throw Error("paypal_mismatch");
  if (result.status === "APPROVED") {
    if (
      new Date(order.reservation_expires_at).getTime() <= Date.now() ||
      order.inventory_status !== "reserved"
    )
      throw Error("expired");
    result = await paypal(path + "/capture", {}, "cap-" + order.id);
  }
  const capture = result.purchase_units?.[0]?.payments?.captures?.[0];
  if (
    result.id !== order.checkout_external_id ||
    result.status !== "COMPLETED" ||
    !capture?.id ||
    capture.status !== "COMPLETED"
  )
    throw Error("paypal_pending");
  await settle({
    provider: "paypal",
    id: capture.id,
    status: "approved",
    external_reference: order.id,
    currency_id: capture.amount.currency_code,
    transaction_amount: Number(capture.amount.value),
  });
}
