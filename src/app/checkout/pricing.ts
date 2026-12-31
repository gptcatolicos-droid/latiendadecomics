import {getExchangeRate,getSetting} from '@/lib/db';

export async function checkoutPricing(){
 const [rate,setting]=await Promise.all([
   getExchangeRate(),getSetting('usd_to_cop')
 ]);
 return {exchangeRate:Number(setting)||Number(rate.usd_to_cop)||4100};
}
