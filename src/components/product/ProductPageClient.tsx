'use client';
import {editionDescription} from '@/lib/editionDescription';
import {useRememberBook} from '../RecentBooks';
import Recommendations from './Recommendations';
import type {Recommendation} from '@/modules/catalog/recommend';
import StoreFooter from '@/components/StoreFooter';
import {ProductLabels,delivery} from '../ProductLabels';
import { useState, useEffect, useRef } from 'react';
import { useCart } from '@/hooks/useCart';
import { useRouter } from 'next/navigation';
import type { Product } from '@/types';
import ProductMediaShowcase from './ProductMediaShowcase';

type StoreVariant = { id: string; title: string; option_values?: Record<string,string>; price_usd?: number|null; price_cop?: number|null; stock: number };


import '../shop.css';
import './edition.css';

type Preview = {
  usd:boolean;
  back:()=>void;
  add:(qty:number)=>void;
};
import GallerySuggestion from '@/components/GallerySuggestion';
import type {GalleryLink} from '@/lib/gallery-match';
type Message={role:'user'|'assistant';content:string; gallery?:GalleryLink};

export function EditionConversation({product,variant,initialGallery}:{initialGallery?:GalleryLink;product:Product;variant?:string}){
  const [messages,setMessages]=useState<Message[]>([]);
  const [busy,setBusy]=useState(false);
  const feed=useRef<HTMLDivElement>(null);
  const author=product.author?.trim();
  const credits=[author && 'por '+author,product.publisher && 'de '+product.publisher, product.year && 'publicada en '+product.year].filter(Boolean).join(', ');
  const description=editionDescription(product.title,product.description);
  const [summary,setSummary]=useState<string|null>(null);
  useEffect(()=>{
    if(description)return;
    const controller=new AbortController();
    fetch('/api/products/'+encodeURIComponent(product.id)+'/ask',{
      method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({currency:'COP',variant,messages:[{role:'user',content:'Presenta la obra en dos frases atractivas, sin spoilers. Describe su estilo y qué tipo de lector podría disfrutarla. Separa los datos confirmados de esta edición.'}]})
    }).then(async r=>{
      if(r.ok&&r.headers.get('X-Jarvis-Source')==='openai'){
        const data=await r.json();
        if(!controller.signal.aborted)setSummary(data.text);
      }
    }).catch(()=>{}).finally(()=>{if(!controller.signal.aborted)setSummary(old=>old??'')});
    return ()=>controller.abort();
  },[product.id,description,variant]);
  const intro=description || (summary===null?'Consultando los detalles de esta edición…':summary) ||
    'Estás viendo '+product.title+(credits?', '+credits:'')+'. '+(product.isbn?'Su ISBN es '+product.isbn+'. ':'')+
    'Aún no tenemos la sinopsis. Puedes preguntarme por el precio, la disponibilidad o la entrega.';
  useEffect(()=>{
    if(feed.current&&messages.length)feed.current.scrollTop=feed.current.scrollHeight;
  },[messages,busy]);

  async function ask(text:string){
    if(!text.trim()||busy)return;
    const next:Message[]=[...messages,{role:'user',content:text.trim()}];
    setMessages(next);setBusy(true);
    let gallery:GalleryLink|undefined;
    let answer='No pude consultar esta edición. Inténtalo de nuevo.';
    try{
      const response=await fetch('/api/products/'+encodeURIComponent(product.id)+'/ask',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({messages:next.slice(-10),currency:'COP',variant})
      });
      const data=await response.json();
      if(data.text)answer=data.text;
      gallery=data.gallery;
    }catch{}finally{
      setMessages([...next,{role:'assistant',content:answer,gallery}]);setBusy(false);
    }
  }

  return <>
      <form onSubmit={e=>{
        e.preventDefault();
        const input=e.currentTarget.elements.namedItem('question') as HTMLInputElement;
        if(!busy && input.value.trim()){if(window.matchMedia('(max-width:800px)').matches)input.blur();void ask(input.value);input.value=''}
      }}>
        <input aria-label="Pregunta a Jarvis sobre esta edición" name="question" placeholder="Pregúntame sobre esta edición…" maxLength={450} autoComplete="off"/>
        <button disabled={busy} aria-label="Enviar pregunta">↑</button>
      </form>
      <div ref={feed} className="j-feed" role="log" aria-label="Conversación con Jarvis">
        <p><b>Jarvis</b>{intro}<GallerySuggestion gallery={initialGallery}/></p>
        {messages.map((m,i)=><p key={i}><b>{m.role==='user'?'Tú':'Jarvis'}</b>{m.content}<GallerySuggestion gallery={m.gallery}/></p>)}
        {busy&&<p>Consultando esta edición…</p>}
      </div>
  </>
}

export default function ProductPageClient({product,preview,onBack,related,gallery}:{gallery?:GalleryLink;product:Product;related?:Recommendation[];onBack?:()=>void;preview?:Preview}) {
  useRememberBook(preview?undefined:product.id);
  const [qty,setQty]=useState(1);
  const [activeImg,setActiveImg]=useState(0);
  const [variantError,setVariantError]=useState(false);
  const zoom=useRef<HTMLDialogElement>(null);
  const {totalItems,addItem}=useCart();
  const [added,setAdded]=useState(false);
  const [buyMode, setBuyMode] = useState<'normal' | 'preventa' | 'installments'>('normal');
  const [installmentPlan, setInstallmentPlan] = useState<number>(0);
  const [activeCoupon, setActiveCoupon] = useState<any>(null);
  const [productMedia, setProductMedia] = useState<any[]>([]);
  const [variants, setVariants] = useState<StoreVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [variantsLoaded, setVariantsLoaded] = useState(false);
  const [variantExchangeRate, setVariantExchangeRate] = useState(4100);

  const router = useRouter();

  useEffect(() => {
    fetch(`/api/products/${product.id}/media`).then(r => r.json()).then(d => {
      if (d.success) setProductMedia(d.data || []);
    }).catch(() => {});
    setVariantsLoaded(false);
    fetch(`/api/products/${product.id}/variants`).then(r => r.json()).then(d => {
      if(!d.success)throw Error(); const available=d.data || [];
      setVariants(available);
      setSelectedVariantId(available[0]?.id || '');
      if (d.exchange_rate) setVariantExchangeRate(Number(d.exchange_rate));
      setVariantsLoaded(true);
    }).catch(() => { setVariantError(true); });
    // Fetch active coupon only if this product has show_coupon_banner enabled
    if (product.show_coupon_banner) {
      fetch('/api/coupons?active=1').then(r => r.json()).then(d => {
        if (d.coupon) setActiveCoupon(d.coupon);
      }).catch(() => {});
    }
    // Set default buy mode
    if (product.installments_enabled && product.category === 'figuras' && (product.installments_options || []).length > 0) {
      setInstallmentPlan((product.installments_options || [3])[0]);
    }
  }, [product.id]);

  const selectedVariant = variants.find(variant => variant.id === selectedVariantId);
  const priceUSD = selectedVariant?.price_usd != null
    ? Number(selectedVariant.price_usd)
    : selectedVariant?.price_cop != null
      ? Number(selectedVariant.price_cop) / variantExchangeRate
      : Number(product.price_usd);
  const priceCOP = selectedVariant?.price_cop != null
    ? Number(selectedVariant.price_cop)
    : selectedVariant?.price_usd != null
      ? Math.round(Number(selectedVariant.price_usd) * variantExchangeRate)
      : product.price_cop ? Number(product.price_cop) : Math.round(priceUSD * variantExchangeRate);
  const images = product.images || [];
  const currentImg = images[activeImg];
  const effectiveStock = selectedVariant ? Number(selectedVariant.stock) : Number(product.stock);
  const inStock = variantsLoaded && (variants.length === 0 || Boolean(selectedVariant)) && (effectiveStock === -1 || effectiveStock > 0);

  const preventaPercent = product.preventa_percent || 25;
  const preventaDeposit = Math.round(priceCOP * (preventaPercent / 100));
  const preventaRemaining = priceCOP - preventaDeposit;

  const installmentAmt = installmentPlan > 0 ? Math.round(priceCOP / installmentPlan) : 0;

  function handleAddCart() {
    if (!canBuy) return;
    if(preview){preview.add(qty);return;}
    addItem({ id: product.id, title: product.title, variant_id: selectedVariant?.id, variant_title: selectedVariant?.title, price_usd: buyMode==='preventa'?Math.round(priceUSD*preventaPercent)/100:priceUSD, price_cop: buyMode==='preventa'?preventaDeposit:priceCOP, image_url: images[0]?.url, supplier: product.supplier, product_url: product.supplier_url }, qty, buyMode==='preventa');
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  function handleBuyNow() { handleAddCart(); setTimeout(() => router.push('/checkout'), 300); }

  const canBuy=inStock && priceCOP>0 && priceUSD>0 && Number.isFinite(priceUSD) && Number.isFinite(priceCOP) && !(preview&&selectedVariant);
  const usd=false;
  const money=(cop:number,dollars:number)=>usd?'US$ '+dollars.toFixed(2):'$'+cop.toLocaleString('es-CO');
  const author=product.author?.trim();
  const panels=<main className="edition">
    <aside>
      <div className="j-row">
        <strong><i>J</i> Jarvis</strong>
        {preview||onBack?<button onClick={preview?.back||onBack}>← Volver a resultados</button>:<a href="/catalogo">← Catálogo</a>}
      </div>
      <h2>Sobre esta <em>edición</em></h2>
      <EditionConversation initialGallery={gallery} key={selectedVariant?.id||product.id} product={product} variant={selectedVariant?.id}/>
      <Recommendations key={product.id} id={product.id} initial={related}/>
    </aside>
    <article>
      <div className="edition-grid">
        {currentImg&&<div className="edition-gallery">
          <button className="edition-zoom" onClick={()=>zoom.current?.showModal()} aria-label="Ampliar portada">
            <img src={currentImg.url} alt={product.title} fetchPriority="high"/>
            <span className="edition-expand" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6M10 7v6"/></svg></span>
          </button>
          {images.length>1&&<div className="edition-thumbs">{images.map((im,index)=>
            <button key={im.id} aria-label={'Foto '+(index+1)} aria-pressed={activeImg===index} onClick={()=>setActiveImg(index)}><img alt="" src={im.url}/></button>)}</div>}
          <dialog ref={zoom} aria-label="Portada ampliada" onClick={()=>zoom.current?.close()}>
            <button aria-label="Cerrar portada">Cerrar ×</button><img src={currentImg.url} alt={product.title}/>
          </dialog>
        </div>}
        <div className="edition-info">
          <b>{product.publisher||product.universe||'La Tienda de Comics'}</b>
          <h1>{product.title} - La Tienda de Comics</h1>
          {author&&<p>{author}</p>}
          <ProductLabels item={product} available={inStock}/>
          {variants.length>0&&<select aria-label="Variante" value={selectedVariantId} onChange={e=>{setSelectedVariantId(e.target.value);setQty(1)}}>
            {variants.map(v=><option value={v.id} key={v.id}>{v.title}</option>)}
          </select>}
          <div className="edition-price">
            {Number(product.price_old_cop)>priceCOP&&Number(product.price_old_usd)>priceUSD&&!selectedVariant&&
              <s>{money(Number(product.price_old_cop),Number(product.price_old_usd))}</s>}
            {priceCOP>0&&priceUSD>0&&Number.isFinite(priceCOP)&&Number.isFinite(priceUSD)?<>{money(priceCOP,priceUSD)} <small>{usd?'USD':'COP'}</small></>:'Precio por confirmar'}
          </div>
          {product.show_usd!==false&&Number.isFinite(priceUSD)&&priceUSD>0&&<small className="edition-usd">≈ US$ {priceUSD.toFixed(2)}</small>}
          <div className="edition-delivery">Entrega estimada en {delivery(product)}</div>
          {activeCoupon&&<p>Cupón disponible · {activeCoupon.code}</p>}
          {product.preventa_enabled&&!preview&&<label><input type="checkbox" checked={buyMode==='preventa'} onChange={e=>setBuyMode(e.target.checked?'preventa':'normal')}/> Reservar con el {preventaPercent}%</label>}
          {buyMode==='preventa'&&<p>Anticipo ${preventaDeposit.toLocaleString('es-CO')} · Saldo ${preventaRemaining.toLocaleString('es-CO')} por unidad</p>}
          {product.installments_enabled&&product.category==='figuras'&&!preview&&<label>Simular cuotas
            <select value={installmentPlan} onChange={e=>setInstallmentPlan(Number(e.target.value))}>{product.installments_options?.map(n=><option key={n}>{n}</option>)}</select>
            × ${installmentAmt.toLocaleString('es-CO')}</label>}
          {canBuy?<div className="edition-actions">
            <div className="edition-qty">
              <button aria-label="Restar unidad" disabled={qty===1} onClick={()=>setQty(qty-1)}>−</button>
              {qty}
              <button aria-label="Sumar unidad" disabled={qty>=25||(effectiveStock!==-1&&qty>=effectiveStock)} onClick={()=>setQty(qty+1)}>+</button>
            </div>
            <button className="j-add" onClick={preview?handleAddCart:handleBuyNow}>{preview?'Agregar al carrito':buyMode==='preventa'?'Reservar':'Comprar'}</button>
            {!preview&&<button className="edition-cart" onClick={handleAddCart}>{added?'Agregado ✓':'Agregar al carrito'}</button>}
          </div>:<p>{variantError?'No se pudo verificar el inventario.':!variantsLoaded?'Verificando disponibilidad…':preview&&selectedVariant?'Las variantes aún no están disponibles en la vista previa.':!inStock?'Agotado':'Precio por confirmar'}</p>}
          {(product.isbn||product.year)&&<small>{[product.year,product.isbn&&'ISBN '+product.isbn].filter(Boolean).join(' · ')}</small>}
        </div>
      </div>
      {productMedia.length>0&&<ProductMediaShowcase items={productMedia} productTitle={product.title}/>}
    </article>
  </main>;
  if(preview||onBack)return panels;
  return <><div className="jarvis">
    <header><a className="edition-home" href="/"><img width="165" src="/logo.webp" alt="La Tienda de Comics"/></a>
      <div><a href="/blog" className="gallery-nav">Galerías</a><a href="/mis-pedidos">Mis pedidos</a><button className="j-dark" onClick={()=>router.push('/checkout')}>Carrito ({totalItems})</button></div>
    </header>
    {panels}
  </div><StoreFooter/></>
}
