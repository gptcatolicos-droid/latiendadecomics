'use client';
import Link from 'next/link';
import {useState} from 'react';
const carriers:Record<string,string>={
 USPS:'https://tools.usps.com/go/TrackConfirmAction?tLabels=',
 DHL:'https://www.dhl.com/co-es/home/rastreo.html?tracking-id=',
 UPS:'https://www.ups.com/track?tracknum=',
 FedEx:'https://www.fedex.com/fedextrack/?trknbr=',
 Servientrega:'https://www.servientrega.com/wps/portal/rastreo-envio/',
 Coordinadora:'https://coordinadora.com/rastreo/rastreo-de-guia/detalle-de-rastreo-de-guia/?guia='
};
const states: Record<string, string> = {
  pending: "Pendiente",
  processing: "Preparando pedido",
  shipped: "Enviado",
  delivered: "Entregado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
  approved: "Pago aprobado",
  needs_review: "En revisión",
  failed: "Pago fallido",
  rejected: "Pago rechazado",
};

type Status={tracking_status?:string;status:string;payment_status:string;tracking_carrier:string;tracking_number:string};
export default function Lookup(){
 const [o,setOrder]=useState<Status|null>(null);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 return <main className="help-shop"><Link href="/">← Tienda</Link><h1>Mis pedidos</h1>
 <p>Consulta el estado de tu compra con el número del pedido y el correo que usaste al comprar.</p>
 <form onSubmit={async e=>{
   e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));setBusy(true);setNotice('');setOrder(null);
   try{const r=await fetch('/api/mis-pedidos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
    const result=await r.json();if(r.ok)setOrder(result);else setNotice(result.error)
   }catch{setNotice('No pudimos consultar el estado. Inténtalo de nuevo.')}finally{setBusy(false)}
 }}>
 <input required name="number" placeholder="Número de pedido" aria-label="Número de pedido" maxLength={64}/>
 <input required name="email" type="email" placeholder="Correo electrónico" aria-label="Correo electrónico"/>
 <button disabled={busy}>{busy?'Consultando…':'Consultar'}</button></form>
 <p role="status">{notice}</p>
 {o&&<section aria-live="polite"><h2>{states[o.status]||'En revisión'}</h2><p>Pago · {states[o.payment_status]||'En revisión'}</p>
 {o.tracking_number&&<p>Guía de {o.tracking_carrier} · {o.tracking_number} {Object.prototype.hasOwnProperty.call(carriers,o.tracking_carrier)&&<a target="_blank" rel="noreferrer" href={carriers[o.tracking_carrier]+encodeURIComponent(o.tracking_number)}>Rastrear envío →</a>}</p>}{o.tracking_status&&<p>Estado del envío · {o.tracking_status}</p>}</section>}
 <Link href="/contacto">Contactar con la tienda</Link></main>
}
