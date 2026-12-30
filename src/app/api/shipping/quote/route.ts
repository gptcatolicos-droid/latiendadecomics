import {domesticRates,quote} from '@/lib/envia';
import {createOrderSchema} from '@/modules/orders/schemas';
import {consumeRateLimit,requestClientKey} from '@/infrastructure/rate-limit/memory';
const schema=createOrderSchema.pick({items:true,customer:true,shipping_address:true});
export async function POST(req:Request){
 if(!domesticRates())return new Response(null,{status:404});
 if(!consumeRateLimit('shipping:'+requestClientKey(req.headers),15,600000).allowed)return new Response(null,{status:429});
 const data=schema.safeParse(await req.json().catch(()=>null));
 if(!data.success)return new Response(null,{status:400});
 try{return Response.json(await quote(data.data),{headers:{'Cache-Control':'no-store'}})}
 catch{return new Response(null,{status:422})}
}
