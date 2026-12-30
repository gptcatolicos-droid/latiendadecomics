export function options(){
 return {mercadopago:Boolean(process.env.MP_ACCESS_TOKEN&&process.env.MP_WEBHOOK_SECRET)};
}
