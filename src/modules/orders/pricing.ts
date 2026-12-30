export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateDiscount(
  subtotal: number,
  coupon?: { type: string; value: number } | null
) {
  if (!coupon) return 0;
  if (coupon.type === 'percentage') {
    const percentage = Math.min(100, Math.max(0, coupon.value));
    return roundMoney(subtotal * (percentage / 100));
  }
  if (coupon.type === 'fixed') {
    return roundMoney(Math.min(Math.max(0, coupon.value), subtotal));
  }
  return 0;
}

export function canReserveCoupon(usesCount: number, maxUses: number | null, activeReservations: number) {
  return maxUses === null || usesCount + activeReservations < maxUses;
}

// COP prices are authoritative. Only shipping and fixed USD coupons need conversion.
export function copSummary(subtotal:number,shippingUsd:number,rate:number,coupon?:{type:string;value:number}|null) {
  const shipping = coupon?.type==='free_shipping'?0:Math.round(shippingUsd*rate)
  const discount = coupon?.type==='percentage'?Math.round(calculateDiscount(subtotal,coupon)):
    coupon?.type==='fixed'?Math.min(subtotal,Math.round(Math.max(0,coupon.value)*rate)):0
  return {subtotal,shipping,discount,total:subtotal+shipping-discount}
}
