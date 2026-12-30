import {NextRequest} from 'next/server';
import {requireAdmin} from '@/lib/auth';
import {getExchangeRate,getShippingRate,query} from '@/lib/db';
import {options} from '@/modules/payments/gateways';
import {z} from 'zod';

export async function POST(req:NextRequest){
 const denied=await requireAdmin(req);
 if(denied)return denied;
 const parsed=z.object({provider:z.enum(['bold','mercadopago','paypal']),items:z.array(z.object({id:z.string().min(1).max(100),quantity:z.number().int().min(1).max(50)})).min(1).max(100)}).safeParse(await req.json().catch(()=>null));
 if(!parsed.success)return Response.json({error:'Revisa la bolsa.'},{status:400});
 const {items,provider}=parsed.data;
 const cop=provider!=='paypal';
 const {rows}=await query(`SELECT p.id,p.price_cop,p.price_usd,p.stock,
 (SELECT coalesce(sum(quantity),0) FROM inventory_reservations r WHERE r.product_id=p.id AND variant_id IS NULL AND r.status='active' AND r.expires_at>now()) reserved
 FROM products p WHERE p.id=ANY($1::text[]) AND status='published' AND p.migration_choice IS DISTINCT FROM 'skip' AND universe IN ('DC','Marvel') AND price_usd>0 AND price_cop>0`,[items.map(i=>i.id)]);
 if(rows.length!==items.length)return Response.json({error:'La bolsa incluye productos que ya no están disponibles.'},{status:409});
 let subtotal=0;
 for(const item of items){
   const p=rows.find(r=>r.id===item.id);
   if(!p||(p.stock!==-1&&p.stock-Number(p.reserved)<item.quantity))return Response.json({error:'No hay suficientes unidades disponibles.'},{status:409});
   subtotal+=item.quantity*(cop?Number(p.price_cop):Math.round(Number(p.price_usd)*100));
 }
 const freight=await getShippingRate(cop?'colombia':'international');
 const shipping=Math.round(freight*(cop?Number((await getExchangeRate()).usd_to_cop):100));
 return Response.json({provider,configured:options()[provider],total:(subtotal+shipping)/(cop?1:100),currency:cop?'COP':'USD'});
}
