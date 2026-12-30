import {trackingStatus} from '@/lib/envia';
import {query} from '@/lib/db';
import {consumeRateLimit,requestClientKey} from '@/infrastructure/rate-limit/memory';
import {z} from 'zod';
import {hashPublicToken} from '@/modules/orders/service';

export async function POST(req:Request){
 const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
 const input=z.object({number:z.string().trim().min(6).max(64),email:z.string().trim().email().max(254)}).safeParse(await req.json().catch(()=>null));
 if(!input.success)return reply({error:'Comprueba el número y el correo.'},400);
 const email=input.data.email.toLowerCase();
 if(!consumeRateLimit('order-lookup:'+requestClientKey(req.headers),12,900000).allowed||
 !consumeRateLimit('order-email:'+hashPublicToken(email),10,900000).allowed)return reply({error:'Espera unos minutos antes de volver a intentarlo.'},429);
 const {rows}=await query(`SELECT status,payment_status,tracking_carrier,tracking_number FROM orders
 WHERE order_number=$1 AND lower(customer_email)=$2`,[input.data.number.toUpperCase(),email]);
 if(rows[0]?.tracking_carrier==='Envia.com'&&rows[0].tracking_number)rows[0].tracking_status=await trackingStatus(rows[0].tracking_number);
 return rows[0]?reply(rows[0]):reply({error:'No encontramos un pedido con esos datos. Comprueba el número y el correo.'},404);
}
