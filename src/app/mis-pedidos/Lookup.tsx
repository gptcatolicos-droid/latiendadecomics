'use client';
import StoreFooter from '@/components/StoreFooter';
import {useCart} from '@/hooks/useCart';
import './pedidos.css';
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

type Status={status:string;payment_status:string;tracking_carrier:string;tracking_number:string};
export default function Lookup(){
 const [o,setOrder]=useState<Status|null>(null);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const {totalItems}=useCart();
 const [number,setNumber]=useState('');
 const steps=['pending','processing','shipped','delivered'];
 const progress=o?steps.indexOf(o.status):-1;
 return <div className="orders-shop">
 <header>
  <a href="/" aria-label="La Tienda de Comics, inicio"><img src="/logo.webp" alt="La Tienda de Comics" width="165"/></a>
  <nav aria-label="Tienda"><a href="/" className="orders-home">Inicio</a><a href="/blog">Galerías</a><a href="/catalogo">Catálogo</a><a href="/checkout">Carrito ({totalItems})</a></nav>
 </header>
 <main>
  <section className="orders-intro">
   <div><nav aria-label="Ruta"><a href="/">Inicio</a><span aria-hidden="true"> / </span>Mis pedidos</nav>
   <h1>Mis <em>pedidos</em></h1></div>
   <img src="/pedido-comics.svg" alt="" width="305" height="194"/>
  </section>
  <section className="orders-panel">
  <div>
  {o?<section aria-live="polite" className="order-result">
    <p className="order-number">{number}</p>
    <h2>{states[o.status]||'En revisión'}</h2>
    {progress>=0&&<ol aria-label="Progreso del pedido">
      {['Recibido','Preparación','Enviado','Entregado'].map((step,i)=><li key={step} className={i<=progress?'reached':''} aria-current={i===progress?'step':undefined}>{step}</li>)}
    </ol>}
    <dl><div><dt>Pago</dt><dd>{states[o.payment_status]||'En revisión'}</dd></div>
    {o.tracking_carrier&&<div><dt>Transportadora</dt><dd>{o.tracking_carrier}</dd></div>}
    {o.tracking_number&&<div><dt>Número de guía</dt><dd>{o.tracking_number}</dd></div>}</dl>
    {o.tracking_number&&Object.prototype.hasOwnProperty.call(carriers,o.tracking_carrier)&&<a className="orders-action" target="_blank" rel="noreferrer" href={carriers[o.tracking_carrier]+encodeURIComponent(o.tracking_number)}>Rastrear envío ↗</a>}
    {!o.tracking_number&&progress>=0&&progress<3&&<p>La guía aparecerá aquí cuando la tengamos.</p>}
    <button className="order-again" onClick={()=>setOrder(null)}>← Consultar otro pedido</button>
  </section>:<>
  <h2>¿Dónde está mi pedido?</h2>
  <p>Ingresa el número de pedido y el correo que usaste al comprar para consultar el pago y seguir el envío.</p>
 <form onSubmit={async e=>{
   e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));setBusy(true);setNotice('');setOrder(null);
   try{const r=await fetch('/api/mis-pedidos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
    const result=await r.json();if(r.ok){setNumber(String(values.number).trim().toUpperCase());setOrder(result)}else setNotice(result.error)
   }catch{setNotice('No pudimos consultar el estado. Inténtalo de nuevo.')}finally{setBusy(false)}
 }}>
 <label>Número de pedido<input required name="number" placeholder="LTC-AAAA-000000" minLength={6} maxLength={64} autoCapitalize="characters" spellCheck={false}/></label>
 <label>Correo electrónico<input required name="email" type="email" placeholder="tu@correo.com" autoComplete="email"/></label>
 {notice&&<p className="order-error" role="alert">{notice}</p>}
 <button className="orders-action" disabled={busy}>{busy?'Consultando…':'Consultar pedido'}<span aria-hidden="true">→</span></button></form>
 </>}
 <div className="orders-help">¿Necesitas ayuda? <a href="/contacto">Contáctanos</a></div>
 </div></section></main><StoreFooter/></div>
}
