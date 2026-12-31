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

export const SHIPPING_COP=7500
export const FREE_ABOVE_COP=180000

export function shippingLabel(order:{shipping_cop?:number|null;shipping_usd:number}){
  if(order.shipping_cop==null)return '$'+Number(order.shipping_usd).toFixed(2)+' USD'
  return order.shipping_cop===0?'Gratis':'$'+Number(order.shipping_cop).toLocaleString('es-CO')+' COP'
}

// Discounts apply to merchandise only, before evaluating the shipping threshold.
export function copSummary(subtotal:number,rate:number,coupon?:{type:string;value:number}|null) {
  const discount = coupon?.type==='percentage'?Math.round(calculateDiscount(subtotal,coupon)):
    coupon?.type==='fixed'?Math.min(subtotal,Math.round(Math.max(0,coupon.value)*rate)):0
  const shipping=subtotal-discount>FREE_ABOVE_COP?0:SHIPPING_COP
  return {subtotal,shipping,discount,total:subtotal+shipping-discount}
}
