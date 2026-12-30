import {getExchangeRate} from './db';
import {prepareOffer} from './merchandising';

export async function preparePesoPrice(body:Record<string,any>,creating=false){
  if(body.price_cop==null){
    if(creating||body.price_usd!==undefined||body.discount_percent!==undefined)return 'Ingresa el precio en pesos colombianos.';
    return prepareOffer(body);
  }
  const cop=Number(body.price_cop);
  if(!Number.isSafeInteger(cop)||cop<0||cop>2000000000||(!cop&&body.status!=='draft'))return 'Revisa el precio de venta en COP.';
  const rate=Number((await getExchangeRate()).usd_to_cop);
  if(!(rate>0))return 'Revisa la tasa de cambio de la tienda.';
  const usd=(pesos:number)=>Math.round(pesos*100/rate)/100;
  body.fixed_cop=true;
  body.price_cop=cop;
  body.price_usd=usd(cop);
  const invalid=prepareOffer(body);
  if(invalid)return invalid;
  body.price_usd=usd(body.price_cop);
  if(!body.discount_percent){
    const before=Number(body.price_old_cop);
    body.price_old_cop=Number.isSafeInteger(before)&&before>cop&&before<=2000000000?before:null;
    body.price_old_usd=body.price_old_cop?usd(before):null;
    body.discount_percent=0;
  }
}
