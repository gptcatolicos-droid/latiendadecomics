import {NextRequest} from 'next/server';
import {requireAdmin} from '@/lib/auth';
import {query} from '@/lib/db';
import {checkoutPricing} from '@/app/checkout/pricing';
import {options} from '@/modules/payments/gateways';
import {z} from 'zod';

export async function POST(req:NextRequest){
 const denied=await requireAdmin(req);
 if(denied)return denied;
 const parsed=z.object({zone:z.enum(['colombia','international']),items:z.array(z.object({id:z.string().min(1).max(100),quantity:z.number().int().min(1).max(50)})).min(1).max(100)}).safeParse(await req.json().catch(()=>null));
 if(!parsed.success)return Response.json({error:'Revisa el carrito.'},{status:400});
 const {items,zone}=parsed.data;

 const {rows}=await query(`SELECT p.id,p.price_cop,p.price_usd,p.stock,
 (SELECT coalesce(sum(quantity),0) FROM inventory_reservations r WHERE r.product_id=p.id AND variant_id IS NULL AND r.status='active' AND r.expires_at>now()) reserved
 FROM products p WHERE p.id=ANY($1::text[]) AND status='published' AND p.migration_choice IS DISTINCT FROM 'skip' AND universe IN ('DC','Marvel') AND price_usd>0 AND price_cop>0`,[items.map(i=>i.id)]);
 if(rows.length!==items.length)return Response.json({error:'El carrito incluye productos que ya no están disponibles.'},{status:409});
 let subtotal=0;
 for(const item of items){
   const p=rows.find(r=>r.id===item.id);
   if(!p||(p.stock!==-1&&p.stock-Number(p.reserved)<item.quantity))return Response.json({error:'No hay suficientes unidades disponibles.'},{status:409});
   subtotal+=item.quantity*Number(p.price_cop);
 }
 const pricing=await checkoutPricing();
 const shipping=Math.round((zone==='colombia'?pricing.colombiaShippingUsd:pricing.internationalShippingUsd)*pricing.exchangeRate);
 return Response.json({provider:'mercadopago',configured:options().mercadopago,total:subtotal+shipping,currency:'COP'});
}
