import {query} from '@/lib/db';
import type {CreateOrderInput} from '@/modules/orders/schemas';

export const domesticRates=()=>process.env.ENVIA_ENABLED==='true';
async function request(path:string,body:unknown){
 const key=process.env.ENVIA_API_KEY;
 if(!key)throw new Error('Falta configurar Envia.com');
 const response=await fetch('https://api.envia.com/ship/'+path+'/',{
  method:'POST',cache:'no-store',signal:AbortSignal.timeout(5000),
  headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify(body)
 });
 if(!response.ok)throw new Error('Envia.com no disponible');
 const result=await response.json();
 return Array.isArray(result.data)?result.data:[];
}

export async function trackingStatus(number:string){
 try{
  const rows=await request('generaltrack',{trackingNumbers:[number]});
  const status=rows.find((r:any)=>String(r.trackingNumber)===number)?.status;
  return typeof status==='string'?status.slice(0,100):null;
 }catch{return null}
}

type Shipment=Pick<CreateOrderInput,'items'|'shipping_address'|'customer'>;
export async function quote({items,shipping_address:a,customer}:Shipment){
 const env=process.env;
 const origin={name:env.ENVIA_ORIGIN_NAME,phone:env.ENVIA_ORIGIN_PHONE,street:env.ENVIA_ORIGIN_STREET,
  city:'Chía',state:env.ENVIA_ORIGIN_STATE||'CUN',postalCode:'250002',country:'CO'};
 const destination={name:customer.name,phone:customer.phone,street:a.line1,city:a.city,state:a.state,postalCode:a.postal_code,country:'CO'};
 if(!domesticRates()||a.country_code!=='CO'||!/^\d{6}$/.test(a.postal_code||'')||
 ![...Object.values(origin),...Object.values(destination)].every(Boolean))throw new Error('Datos de envío incompletos');
 const count=items.reduce((n,i)=>n+i.quantity,0);
 // A packing profile must be validated for this exact number of books.
 const {kg,length,width,height}=JSON.parse(env.ENVIA_BOXES||'{}')[count]||{};
 if(![kg,length,width,height].every(n=>Number.isFinite(n)&&n>0))throw new Error('Paquete sin configurar');
 const {rows}=await query(`SELECT p.id,v.id as variant,p.price_cop AS base,coalesce(v.price_cop,p.price_cop) AS cop
 FROM products p LEFT JOIN product_variants v ON v.product_id=p.id AND v.id=ANY($2::uuid[])
 WHERE p.id=ANY($1) AND p.status='published'`,[items.map(i=>i.product_id),items.map(i=>i.variant_id).filter(Boolean)]);
 const declaredValue=items.reduce((n,i)=>{
  const row=rows.find(r=>r.id===i.product_id&&(!i.variant_id||r.variant===i.variant_id));
  if(!row||!(Number(i.variant_id?row.cop:row.base)>0))throw new Error('Producto inválido');
  return n+Number(i.variant_id?row.cop:row.base)*i.quantity;
 },0);
 const packages=[{type:'box',content:'Libros',amount:1,declaredValue,weight:kg,weightUnit:'KG',lengthUnit:'CM',dimensions:{length,width,height}}];
 const carriers=(env.ENVIA_CARRIERS||'').split(',').map(s=>s.trim()).filter(Boolean).slice(0,6);
 const results=await Promise.allSettled(carriers.map(carrier=>request('rate',{origin,destination,packages,shipment:{type:1,carrier}})));
 const best=results.flatMap(r=>r.status==='fulfilled'?r.value:[])
 .filter(r=>r?.currency==='COP'&&Number.isFinite(Number(r.totalPrice))&&Number(r.totalPrice)>0&&typeof r.carrier==='string'&&typeof r.service==='string')
 .sort((a,b)=>Number(a.totalPrice)-Number(b.totalPrice))[0];
 if(!best)throw new Error('Sin cobertura');
 return {cop:Math.ceil(Number(best.totalPrice)),service:String(best.carrier+' · '+best.service).slice(0,120)};
}
