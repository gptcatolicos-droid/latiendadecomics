import {domesticRates} from '@/lib/envia';
import {getExchangeRate,getShippingRate,getSetting} from '@/lib/db';

export async function checkoutPricing(){
 const [rate,setting,colombiaShippingUsd,internationalShippingUsd]=await Promise.all([
   getExchangeRate(),getSetting('usd_to_cop'),getShippingRate('colombia'),getShippingRate('international')
 ]);
 return {domesticRates:domesticRates(),exchangeRate:Number(setting)||Number(rate.usd_to_cop)||4100,colombiaShippingUsd,internationalShippingUsd};
}
