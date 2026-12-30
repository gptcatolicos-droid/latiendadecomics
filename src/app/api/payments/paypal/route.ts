import { query } from "@/lib/db";
import { hashPublicToken } from "@/modules/orders/service";
import { capturePaypal, site } from "@/modules/payments/gateways";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const access = p.get("access");
  if (!access || !p.get("token")) return new Response(null, { status: 400 });
  const order = (
    await query(
      "SELECT * FROM orders WHERE id=$1 AND public_token_hash=$2 AND checkout_external_id=$3 AND checkout_provider='paypal'",
      [p.get("id"), hashPublicToken(access), p.get("token")],
    )
  ).rows[0];
  if (!order) return new Response(null, { status: 404 });
  try {
    if (order.payment_status !== "approved") await capturePaypal(order);
  } catch {
    return new Response(
      "No pudimos confirmar el pago. Recarga esta página para revisar el mismo pedido sin iniciar otra compra.",
      {
        status: 503,
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }
  return Response.redirect(
    site + "/confirmacion/" + order.id + "?token=" + encodeURIComponent(access),
    303,
  );
}
