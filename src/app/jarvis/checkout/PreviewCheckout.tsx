'use client';
import {useState} from 'react';
import Link from 'next/link';
import {usePreviewBag} from '@/components/usePreviewBag';
export default function PreviewCheckout({rate,local,international,methods}:{rate:number;local:number;international:number;methods:Record<string,boolean>}){
 const {items,ready}=usePreviewBag();
 const [co,setCo]=useState(true);
 const [alt,setAlt]=useState(false);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const provider=co?(alt?'mercadopago':'bold'):'paypal';
 const currency=co?'COP':'USD';
 const money=(amount:number)=>currency+' '+new Intl.NumberFormat('es-CO',{style:'currency',currency,maximumFractionDigits:co?0:2}).format(amount);
 const shipping=co?Math.round(local*rate):international;
 const price=(line:typeof items[number])=>line.quantity*(co?line.price_cop:line.price_usd);
 const total=items.reduce((sum,line)=>sum+price(line),shipping);
 async function validate(){
   setBusy(true);
   try{
    const response=await fetch('/api/jarvis/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider,items:items.map(({id,quantity})=>({id,quantity}))})});
    const data=await response.json();
    if(!response.ok) setNotice(data.error);
    else if(Math.round(total*100)!==Math.round(data.total*100)) setNotice('El precio cambió. Vuelve a agregar los títulos.');
    else setNotice('Total validado con el catálogo y el inventario · '+money(data.total)+'. No se realizó ningún cobro.');
   }catch{setNotice('No se pudo verificar el pedido.')}
   finally{setBusy(false)}
 }
 return <main className="help-shop"><Link href="/jarvis">← Jarvis</Link>
 <h1>Resumen de compra</h1><p>Vista privada · No se crean pedidos ni se realizan cobros.</p>
 {ready&&items.length>0?<><label>Entrega <select value={co?'CO':'INT'} disabled={busy} onChange={e=>{setNotice('');setCo(e.target.value==='CO')}}><option value="CO">Colombia</option><option value="INT">Internacional</option></select></label>
 {items.map(i=><section key={i.id} style={{display:'flex',alignItems:'center',gap:14}}>{i.image_url&&<img src={i.image_url} width="54" alt=""/>}<strong style={{flex:1}}>{i.quantity} × {i.title}</strong><span>{money(price(i))}</span></section>)}
 <p>Envío · {money(shipping)}</p><h2>Total · {money(total)}</h2>
 <p>{co?<select aria-label="Pago" value={alt?'mp':'bold'} disabled={busy} onChange={e=>{setNotice('');setAlt(e.target.value==='mp')}}><option value="bold">Tarjeta y otros medios</option><option value="mp">Mercado Pago</option></select>:'PayPal'}</p>
 <p>{methods[provider]?'Credenciales configuradas. Falta validar el cobro.':'Falta conectar este medio de pago.'}</p>
 <button disabled={busy} onClick={validate}>{busy?'Validando…':'Probar compra'}</button><p role="status">{notice}</p> <Link href="/admin/pagos">Revisar pagos</Link></>:<p>{ready?'Tu bolsa está vacía.':'Cargando…'}</p>}</main>
}
