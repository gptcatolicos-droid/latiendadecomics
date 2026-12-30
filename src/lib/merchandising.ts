export function sale(cop:number, usd:number, percent:number) {
  return {price_cop: Math.round(cop * (100-percent)/100), price_usd: Math.round(usd * (100-percent))/100}
}

export function prepareOffer(body: Record<string,any>) {
  if (body.delivery_type !== undefined && !['standard','immediate','custom','3-8','8-15','15-30'].includes(body.delivery_type))
    return 'Selecciona un plazo de entrega válido.'
  if (body.preventa_enabled && body.preventa_percent !== undefined &&
    (!Number.isInteger(body.preventa_percent) || body.preventa_percent<10 || body.preventa_percent>100))
    return 'El depósito debe estar entre 10 y 100%.'
  const pct = body.discount_percent
  if (pct === undefined) return
  if (!Number.isInteger(pct) || pct<0 || pct>99) return 'Usa un descuento entero entre 0 y 99%.'
  if (pct) {
    const cop = Number(body.price_cop), usd = Number(body.price_usd)
    const net = sale(cop,usd,pct)
    if (!(net.price_cop>0 && net.price_usd>0 && net.price_cop<cop && net.price_usd<usd)) return 'Revisa el precio y el descuento.'
    Object.assign(body,net,{price_old_cop:cop,price_old_usd:usd})
  }
}
