'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

const id = process.env.NEXT_PUBLIC_GA_ID || '';
const key = 'ltc_analytics_consent';
let active = false;
let last = '';
type Item = { id: string; title: string; price_usd: number; quantity?: number };
type GoogleWindow = Window & { dataLayer?: unknown[]; gtag?: typeof tag };
function tag(...args: unknown[]) {
  // Google tag consumes an Arguments object for each command.
  // eslint-disable-next-line prefer-rest-params
  ((window as GoogleWindow).dataLayer ||= []).push(arguments);
}
function allowed() {
  return location.hostname === 'www.latiendadecomics.com' && !location.pathname.startsWith('/admin') && !location.pathname.startsWith('/jarvis');
}
function readChoice() {
  try { return localStorage.getItem(key); } catch { return 'no'; }
}
function start() {
  if (active) return;
  active = true;
  (window as GoogleWindow).gtag=tag;
  tag('consent', 'default', {analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'});
  tag('js',new Date());
  let referrer='';
  try { referrer=new URL(document.referrer).origin; } catch {}
  tag('config', id, {send_page_view:false, page_location:location.origin+last, page_referrer:referrer, allow_google_signals:false, allow_ad_personalization_signals:false});
  const script=document.createElement('script');
  script.async=true;
  script.referrerPolicy='no-referrer';
  script.src='https://www.googletagmanager.com/gtag/js?id='+id;
  document.head.appendChild(script);
}
export function commerce(event: string, products: Item[], extra: Record<string,unknown>={}) {
  if (!active || !allowed() || readChoice()!=='yes' || !products.length) return;
  const items=products.map(p=>({item_id:String(p.id).slice(0,100), item_name:p.title, price:Number(p.price_usd), quantity:Number(p.quantity || 1)}));
  const value=Number(items.reduce((sum,i)=>sum+i.price*i.quantity,0).toFixed(2));
  tag('event',event,{currency:'USD',value,items,...extra});
}
export function AnalyticsPreference(){
  return <button type="button" onClick={()=>{try{localStorage.removeItem(key);location.reload()}catch{}}}>Cambiar preferencias de analítica</button>;
}
export default function Medicion(){
  const path=usePathname();
  const category=useSearchParams().get('categoria');
  const [choice,setChoice]=useState<string|null>('loading');
  useEffect(()=>{
    if (/^G-[A-Z0-9]+$/.test(id) && allowed()) setChoice(readChoice());
  },[path]);
  useEffect(()=>{
    if (choice!=='yes'||!allowed()) return;
    const url=path.startsWith('/confirmacion/')?'/confirmacion':path+(path==='/catalogo'&&category&&/^(comics|manga|figuras|accesorios)$/.test(category)?'?categoria='+category:'');
    if (last===url) return;
    const first=!active;
    last=url;
    start();
    tag('set',{page_location:location.origin+url});
    // Enhanced Measurement handles later history changes in this stream.
    if(first) tag('event','page_view',{page_location:location.origin+url,page_title:document.title});
    const el=document.querySelector<HTMLElement>('[data-shop-event]');
    if (el?.dataset.shopEvent){
      const {event,products,extra}=JSON.parse(el.dataset.shopEvent);
      if(event==='purchase'){
        const sent='ltc_paid_'+extra.transaction_id;
        try {if(localStorage.getItem(sent))return;localStorage.setItem(sent,'1')}catch{}
      }
      commerce(event,products,extra);
    }
    if(path==='/checkout') {
      try { commerce('begin_checkout',JSON.parse(localStorage.getItem('ltc_cart')||'[]')); } catch {}
    }
  },[path,choice,category]);
  function choose(value:string){
    try{localStorage.setItem(key,value);setChoice(value)}catch{setChoice('no')}
  }
  if (choice!==null || path.startsWith('/admin')) return null;
  return <aside aria-label="Preferencias de analítica" style={{position:'fixed',zIndex:99999,left:12,bottom:12,maxWidth:'min(380px, calc(100vw - 24px))',background:'white',color:'#111',padding:16,borderRadius:12,boxShadow:'0 4px 22px #0002',fontSize:14}}>
    ¿Nos permites usar Google Analytics para medir visitas y compras? <a href="/privacidad">Privacidad</a>
    <div style={{display:'flex',gap:10,marginTop:12}}>{['Aceptar','Rechazar'].map((label,i)=><button type="button" key={label} onClick={()=>choose(i?'no':'yes')} style={{flex:1,padding:10,border:'1px solid #ddd',borderRadius:10,background:'#fff',color:'#111',cursor:'pointer'}}>{label}</button>)}</div>
  </aside>;
}
