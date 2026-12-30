import { createHmac, createHash } from "node:crypto";
import { afterEach, describe, it, expect, vi } from "vitest";
import { boldSigned, boldCheckout, options } from "@/modules/payments/gateways";
import { paymentMatchesOrder } from "@/modules/payments/service";
import { createReservedOrder } from "@/modules/orders/service";
import { query } from "@/lib/db";
import { settle } from "@/modules/payments/gateways";
import { catalog } from "@/modules/catalog/store";
afterEach(() => vi.unstubAllEnvs());
describe("payment channels", () => {
  it("signs the exact COP amount and verifies the unmodified event", () => {
    vi.stubEnv("BOLD_ENABLED", "true");
    vi.stubEnv("BOLD_IDENTITY_KEY", "public");
    vi.stubEnv("BOLD_SECRET_KEY", "test");
    expect(options().bold).toBe(true);
    const config = boldCheckout("order", 99991, "token");
    expect(config.integritySignature).toBe(
      createHash("sha256").update("LTC-order99991COPtest").digest("hex"),
    );
    const payload = Buffer.from('{"type":"SALE_APPROVED"}');
    const signature = createHmac("sha256", "test")
      .update(payload.toString("base64"))
      .digest("hex");
    expect(boldSigned(payload, signature)).toBe(true);
    expect(boldSigned(Buffer.from("other"), signature)).toBe(false);
  });
  it.each(["bold", "mercadopago", "paypal"] as const)(
    "validates amount, channel and currency for %s",
    (provider) => {
      const order = {
        id: "book",
        total_usd: 25.01,
        total_cop: 100025,
        checkout_provider: provider,
      };
      const payment = {
        id: "pay",
        provider,
        external_reference: "book",
        transaction_amount: provider === "paypal" ? 25.01 : 100025,
        currency_id: provider === "paypal" ? "USD" : "COP",
      };
      expect(paymentMatchesOrder(payment, order)).toBe(true);
      expect(
        paymentMatchesOrder(
          { ...payment, transaction_amount: payment.transaction_amount - 0.01 },
          order,
        ),
      ).toBe(false);
      expect(
        paymentMatchesOrder(
          { ...payment, provider: provider === "paypal" ? "bold" : "paypal" },
          order,
        ),
      ).toBe(false);
      expect(
        paymentMatchesOrder({ ...payment, currency_id: "EUR" }, order),
      ).toBe(false);
    },
  );
});
it.skipIf(
  process.env.LTC_TEST_DB !== "local" ||
    !process.env.DATABASE_URL?.startsWith("postgres://shop@127.0.0.1:55439/"),
)("reserves a real order and settles once", async () => {
  const id = crypto.randomUUID();
  await query(
    "INSERT INTO products(id,slug,title,price_usd,price_cop,status,stock) VALUES ($1,$1,$1,25.01,100025,'published',2)",
    [id],
  );
  expect((await catalog(id))[0]?.id).toBe(id);
  const order = await createReservedOrder({
    payment_provider: "bold",
    customer: { name: "Test", email: "test@example.org" },
    shipping_address: {
      country: "Colombia",
      country_code: "CO",
      line1: "Test street",
      city: "Bogotá",
    },
    items: [{ product_id: id, quantity: 1, is_preventa: false }],
  });
  const rate = Number(
    (
      await query(
        "SELECT usd_to_cop FROM exchange_rates ORDER BY id DESC LIMIT 1",
      )
    ).rows[0].usd_to_cop,
  );
  expect(order.totalCop).toBe(100025 + Math.round(rate * order.shippingUsd));
  const payment = {
    provider: "bold" as const,
    id: crypto.randomUUID(),
    external_reference: order.orderId,
    transaction_amount: order.totalCop,
    currency_id: "COP",
    status: "approved",
  };
  await query("UPDATE orders SET confirmation_sent_at=NOW() WHERE id=$1", [
    order.orderId,
  ]);
  await settle(payment);
  await settle(payment);
  expect(
    (await query("SELECT stock FROM products WHERE id=$1", [id])).rows[0].stock,
  ).toBe(1);
});
