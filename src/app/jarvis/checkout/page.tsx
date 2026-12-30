import {getAdminSession} from '@/lib/auth';
import {redirect} from 'next/navigation';
import {checkoutPricing} from '../../checkout/pricing';
import PreviewCheckout from './PreviewCheckout';
export default async function Checkout(){
  if(!await getAdminSession())redirect('/admin/login?jarvis=1');
  return <PreviewCheckout pricing={await checkoutPricing()}/>;
}
