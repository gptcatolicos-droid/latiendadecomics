import {notFound} from 'next/navigation';
import {query,ensureInit} from '@/lib/db';
import Checkout from '../../Checkout';
import {checkoutPricing} from '../../pricing';

export const dynamic='force-dynamic';
export const metadata={title:'Vista previa del checkout',robots:{index:false,follow:false}};
export default async function Page({params}:{params:{slug:string}}){
 await ensureInit();
 const {rows:[item]}=await query(`SELECT p.id,p.slug,p.title,p.stock,p.price_cop,p.price_usd::float8,1 AS quantity,
  (SELECT url FROM product_images WHERE product_id=p.id ORDER BY is_primary DESC,sort_order LIMIT 1) image_url
  FROM products p WHERE p.slug=$1 AND p.status='published' AND p.price_cop>0 AND p.price_usd>0`,[params.slug]);
 if(!item)notFound();
 return <Checkout key={item.id} pricing={await checkoutPricing()} demo={item}/>;
}
