import { boldSigned, settle } from "@/modules/payments/gateways";
export async function POST(req: Request) {
  const raw = Buffer.from(await req.arrayBuffer());
  if (
    raw.length > 128000 ||
    !boldSigned(raw, req.headers.get("x-bold-signature") || "")
  )
    return new Response(null, { status: 401 });
  try {
    const { type, data } = JSON.parse(raw.toString());
    const ref = data?.metadata?.reference;
    if (type !== "SALE_APPROVED" || !/^LTC-[a-f0-9-]{36}$/i.test(ref))
      return Response.json({ ignored: true });
    const r = await fetch(
      "https://payments.api.bold.co/v2/payment-voucher/" + ref,
      {
        headers: {
          Authorization: "x-api-key " + process.env.BOLD_IDENTITY_KEY,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!r.ok) throw Error();
    const v = await r.json();
    if (
      v.payment_status !== "APPROVED" ||
      !v.transaction_id ||
      v.reference_id !== ref ||
      v.transaction_id !== data.payment_id ||
      v.currency !== "COP" ||
      data.amount?.currency !== "COP" ||
      Number(v.total) !== Number(data.amount.total)
    )
      throw Error();
    await settle({
      provider: "bold",
      id: v.transaction_id,
      status: "approved",
      external_reference: ref.slice(4),
      currency_id: "COP",
      transaction_amount: Number(v.total),
    });
    return Response.json({ received: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
