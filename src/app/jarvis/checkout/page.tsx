import {getAdminSession} from '@/lib/auth';
import {redirect} from 'next/navigation';
import {getShippingRate,getExchangeRate} from '@/lib/db';
import {options} from '@/modules/payments/gateways';
import PreviewCheckout from './PreviewCheckout';
export default async function Checkout(){
  if(!await getAdminSession())redirect('/admin/login?jarvis=1');
  const [rate,local,international]=await Promise.all([getExchangeRate(),getShippingRate('colombia'),getShippingRate('international')]);
  return <PreviewCheckout rate={Number(rate.usd_to_cop)} local={local} international={international} methods={options()}/>;
}
