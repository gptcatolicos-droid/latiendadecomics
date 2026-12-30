import Checkout from './Checkout';
import {checkoutPricing} from './pricing';

export const dynamic='force-dynamic';
export const metadata={title:'Finalizar compra',robots:{index:false,follow:false}};
export default async function Page(){
 return <Checkout pricing={await checkoutPricing()}/>;
}
