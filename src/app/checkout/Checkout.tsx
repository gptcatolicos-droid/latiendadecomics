'use client';
import {mobile} from '@/modules/orders/mobile';
import StoreFooter from '@/components/StoreFooter';
import {copSummary} from '@/modules/orders/pricing';
import { useState, useEffect } from 'react';
import { useCart } from '@/hooks/useCart';
import './checkout.css';

const COUNTRIES = [
  { code: 'CO', name: 'Colombia 🇨🇴', zone: 'colombia' },
  { code: 'MX', name: 'México 🇲🇽', zone: 'international' },
  { code: 'AR', name: 'Argentina 🇦🇷', zone: 'international' },
  { code: 'CL', name: 'Chile 🇨🇱', zone: 'international' },
  { code: 'PE', name: 'Perú 🇵🇪', zone: 'international' },
  { code: 'EC', name: 'Ecuador 🇪🇨', zone: 'international' },
  { code: 'VE', name: 'Venezuela 🇻🇪', zone: 'international' },
  { code: 'US', name: 'Estados Unidos 🇺🇸', zone: 'international' },
  { code: 'OTHER', name: 'Otro país 🌎', zone: 'international' },
];


export type Pricing={exchangeRate:number;colombiaShippingUsd:number;internationalShippingUsd:number};
type Line={id:string;line_id?:string;slug?:string;title:string;variant_id?:string;variant_title?:string;image_url?:string;quantity:number;stock?:number;price_usd:number;price_cop:number;is_preventa?:boolean};
type Preview={items:Line[];ready:boolean;updateQty:(id:string,quantity:number)=>void};
const pesos=(n:number)=>'$'+n.toLocaleString('es-CO');
export default function Checkout({pricing,demo,preview}:{pricing:Pricing;demo?:Line;preview?:Preview}){
  const real=useCart();
  const {cartId,setCustomerEmail}=real;
  const [sample,setSample]=useState<Line[]>(demo?[demo]:[]);
  const cart=demo?sample:preview?preview.items:real.items;
  const testing=Boolean(demo||preview);
  const [notice,setNotice]=useState('');
  const back=preview?'/jarvis':demo?'/producto/'+demo.slug:'/catalogo';
  function change(id:string,qty:number){
    if(loading)return;
    setNotice('');setError('');
    if(demo)setSample(qty?[{...demo,quantity:qty}]:[]);
    else (preview||real).updateQty(id,qty);
  }
  const [country, setCountry] = useState('CO');
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState<any>(null);
  const [couponError, setCouponError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [phoneTouched,setPhoneTouched]=useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [form, setForm] = useState({
    name: '', email: '', phone: '',
    line1: '', city: '', postal: '',
  });

  useEffect(() => {
    if (testing || !marketingConsent || !cartId || cart.length === 0 || !/^\S+@\S+\.\S+$/.test(form.email)) return;
    const timer = window.setTimeout(() => {
      setCustomerEmail(form.email);
      const params = new URLSearchParams(window.location.search);
      fetch('/api/abandoned-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'capture',
          cartId,
          email: form.email,
          marketingConsent: true,
          items: cart.map(item => ({
            productId: String(item.id),
            variantId: item.variant_id || undefined,
            title: String(item.title || 'Producto'),
            quantity: Number(item.quantity || 1),
            priceUsd: Number(item.price_usd || 0),
            imageUrl: item.image_url || undefined,
          })),
          subtotalUsd: cart.reduce((sum, item) => sum + Number(item.price_usd || 0) * Number(item.quantity || 1), 0),
          source: {
            source: params.get('utm_source') || undefined,
            medium: params.get('utm_medium') || undefined,
            campaign: params.get('utm_campaign') || undefined,
            content: params.get('utm_content') || undefined,
            term: params.get('utm_term') || undefined,
            clickId: params.get('gclid') || params.get('fbclid') || params.get('ttclid') || undefined,
          },
        }),
      }).catch(() => {});
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [testing, cart, cartId, form.email, marketingConsent, setCustomerEmail]);

  const zone = COUNTRIES.find(c => c.code === country)?.zone || 'colombia';
  const shippingUsd = zone === 'colombia' ? pricing.colombiaShippingUsd : pricing.internationalShippingUsd;
  const subtotal = cart.reduce((s, i) => s + i.price_usd * i.quantity, 0);
  const summary=copSummary(cart.reduce((sum,i)=>sum+(Number(i.price_cop)||Math.round(i.price_usd*pricing.exchangeRate))*i.quantity,0),shippingUsd,pricing.exchangeRate,couponApplied);
  const totalCop = summary.total;

  const applyCoupon = async () => {
    setCouponError('');
    if (!coupon.trim()) return;
    // Prevent applying a second coupon — only one per order
    if (couponApplied) {
      setCouponError('Solo se puede aplicar un cupón por compra. Elimina el actual primero.');
      return;
    }
    try {
      const r = await fetch(`/api/coupons?code=${encodeURIComponent(coupon.trim().toUpperCase())}`);
      const data = await r.json();
      if (data.success) { setCouponApplied(data.data); setCouponError(''); }
      else setCouponError('Cupón no válido o expirado');
    } catch { setCouponError('Error al validar el cupón'); }
  };


  const belowMin=Number(couponApplied?.min_order_usd)>subtotal;
  const phone=mobile(form.phone,country);
  async function submit(){
    if(loading||!cart.length||belowMin)return;
    setError('');setNotice('');
    if(demo){
      setNotice(demo.stock!==-1&&Number(demo.stock)<cart[0].quantity?'No hay suficientes unidades disponibles.':'Total de prueba · '+pesos(totalCop)+' COP. No se creó ningún pedido ni se realizó un cobro.');
      return;
    }
    if(preview){
      setLoading(true);
      try{
        const r=await fetch('/api/jarvis/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({zone,items:cart.map(({id,quantity})=>({id,quantity}))})});
        const data=await r.json();
        if(!r.ok)setError(data.error);
        else if(data.total!==totalCop)setError('El precio cambió. Actualiza el carrito.');
        else setNotice('Total e inventario verificados. No se creó ningún pedido ni se realizó un cobro.');
      }catch{setError('No se pudo verificar el carrito.')}finally{setLoading(false)}
      return;
    }
    if(!phone){
      setPhoneTouched(true);
      document.getElementById('contact-phone')?.focus();
      return;
    }
    if (!form.name || !form.email || !form.line1 || !form.city) {
      setError('Por favor completa todos los campos obligatorios');
      return;
    }
    setLoading(true); setError('');
    try {
      const selectedCountry = COUNTRIES.find(c => c.code === country)!;
      const params = new URLSearchParams(window.location.search);
      const r = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { name: form.name, email: form.email, phone, country },
          shipping_address: {
            line1: form.line1, city: form.city, postal_code: form.postal,
            country: selectedCountry.name, country_code: country,
          },
          items: cart.map(i => ({ product_id: i.id, variant_id: i.variant_id || undefined, quantity: i.quantity, is_preventa: Boolean(i.is_preventa) })),
          coupon_code: couponApplied?.code || null,
          shipping_zone: zone, expected_cop:totalCop,
          cart_id: marketingConsent ? cartId : undefined,
          attribution: {
            source: params.get('utm_source') || undefined,
            medium: params.get('utm_medium') || undefined,
            campaign: params.get('utm_campaign') || undefined,
            content: params.get('utm_content') || undefined,
            term: params.get('utm_term') || undefined,
            click_id: params.get('gclid') || params.get('fbclid') || params.get('ttclid') || undefined,
          },
        }),
      });
      const data = await r.json();
      if (!data.success) { setError(data.error || 'Error al crear el pedido'); return; }

      if(data.data?.payment_init_point)window.location.assign(data.data.payment_init_point);
      else setError('No se pudo abrir Mercado Pago. Revisa tu pedido antes de reintentar.');
    }catch{setError('No se pudo iniciar el pago. Revisa tu conexión.')}
    finally{setLoading(false)}
  }
  const field=(name:keyof typeof form,label:string,autocomplete:string,type='text',min=2,max=120,optional=false)=>(
    <label>{label}
      <input type={type} autoComplete={testing?'off':autocomplete} required={!optional} minLength={min} maxLength={max}
        value={form[name]} onChange={e=>setForm({...form,[name]:e.target.value})} />
    </label>
  );
  const ready=demo|| (preview?preview.ready:cartId);
  return <><div className="purchase">
    <header><a href="/"><img src="/logo.webp" alt="La Tienda de Comics"/></a><a href="/blog">Galerías</a><a href={back}>← {demo?'Volver al producto':'Seguir comprando'}</a></header>
    {!ready?<p>Cargando carrito…</p>:!cart.length?<div className="empty-cart"><h1>Tu carrito está vacío</h1>
      {demo?<button onClick={()=>change(demo.id,1)}>Restaurar producto</button>:<a href={back}>Ver productos →</a>}</div>:
    <form autoComplete={testing?'off':'on'} noValidate={testing} onSubmit={e=>{e.preventDefault();void submit()}}>
      <section className="shipping">
        <h1>Finalizar <span>compra</span></h1>
        {testing&&<p className="test-note">Vista previa · Sin pedidos ni cobros. No necesitas ingresar datos personales.</p>}
        <h2>Contacto</h2>
        <div className="field-grid">
          {field('email','Correo electrónico','email','email',3,254)}
          <label>Celular WhatsApp
            <input id="contact-phone" type="tel" inputMode="tel" autoComplete={testing?'off':'tel'}
              required={!testing} maxLength={40} placeholder={country==='CO'?'300 123 4567':'+ Indicativo y número'}
              aria-invalid={phoneTouched&&!phone} aria-describedby="phone-help"
              value={form.phone} onBlur={()=>setPhoneTouched(!testing)}
              onChange={e=>setForm({...form,phone:e.target.value})}/>
          </label>
        </div>
        <p id="phone-help" className="phone-help" aria-live="polite">
          {phoneTouched&&!phone ? <strong>{country==='CO'?'Ingresa un celular colombiano de 10 dígitos que empiece por 3 o usa el indicativo internacional con +.':'Revisa tu celular e incluye el indicativo internacional con +.'}</strong>
            :'Usaremos tu WhatsApp para consultas sobre tu pedido y la entrega.'}
        </p>
        {!testing&&<label className="opt-in"><input type="checkbox" checked={marketingConsent} onChange={e=>setMarketingConsent(e.target.checked)}/>Quiero recibir recordatorios de mi carrito y novedades de la tienda.</label>}
        <h2>Entrega</h2>
        <div className="field-grid">
          <div style={{gridColumn:'1 / -1'}}>{field('name','Nombre y apellido','name')}</div>
          <label>País<select value={country} onChange={e=>{setCountry(e.target.value);setNotice('')}}>
            {COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.name.split(' ')[0]==='Estados'?'Estados Unidos':c.name.split(' ')[0]}</option>)}
          </select></label>
          {field('city','Ciudad','address-level2','text',2,100)}
          {field('line1','Dirección de entrega','street-address','text',4,200)}
          {field('postal','Código postal (opcional)','postal-code','text',0,24,true)}
        </div>
        <p className="legal">Consulta nuestros <a href="/terminos" target="_blank">términos</a> y la <a href="/privacidad" target="_blank">política de privacidad</a>.</p>
      </section>
      <aside>
        <h2>Tu carrito <span>({cart.reduce((n,i)=>n+i.quantity,0)})</span></h2>
        {cart.map(item=>{
          const key=item.line_id||item.id;
          return <div key={key} className="cart-line">
            {item.image_url&&<img src={item.image_url} alt={item.title}/>}
            <div><h3>{item.title}</h3>{item.variant_title}<small>{item.is_preventa?'Anticipo de preventa':''}</small>
              <div className="edit-line">
                <div className="qty"><button type="button" aria-label="Restar unidad" disabled={item.quantity<=1||loading} onClick={()=>change(key,item.quantity-1)}>−</button>{item.quantity}
                  <button type="button" aria-label="Sumar unidad" disabled={loading||item.quantity>=25} onClick={()=>change(key,item.quantity+1)}>+</button></div>
                <button type="button" onClick={()=>change(key,0)}>Quitar</button>
              </div>
            </div>
            <strong>{pesos((item.price_cop||Math.round(item.price_usd*pricing.exchangeRate))*item.quantity)}</strong>
          </div>
        })}
        {!preview&&<div className="coupon">
          <input aria-label="Código de descuento" placeholder="Código de descuento" disabled={!!couponApplied} value={coupon} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(!couponApplied)void applyCoupon()}}} onChange={e=>setCoupon(e.target.value.toUpperCase())}/>
          <button type="button" onClick={()=>{setNotice('');if(couponApplied)setCouponApplied(null);else void applyCoupon()}}>{couponApplied?'Quitar':'Aplicar'}</button>
        </div>}
        {couponError&&<p role="alert">{couponError}</p>}
        {belowMin&&<p role="alert">El carrito no alcanza el mínimo del cupón.</p>}
        <div className="amount"><span>Subtotal</span>{pesos(summary.subtotal)}</div>
        <div className="amount"><span>Envío {zone==='colombia'?'en Colombia':'internacional'}</span>{summary.shipping?pesos(summary.shipping):'Gratis'}</div>
        {summary.discount>0&&<div className="amount"><span>Descuento</span>−{pesos(summary.discount)}</div>}
        <div className="amount grand"><strong>Total</strong><strong><small>COP</small> {pesos(totalCop)}</strong></div>
        <button type="submit" className="pay" disabled={loading||belowMin||totalCop<=0}>{loading?'Procesando…':testing?'Probar compra':'Comprar'}</button>
        <p className="method">Pago seguro con <strong>Mercado Pago</strong> en pesos colombianos. {process.env.NEXT_PUBLIC_MP_STORE_BRANDED!=='true'&&<>En la pantalla de pago puede aparecer <strong>MixingMusic</strong>. Verifica que el detalle diga La Tienda de Comics y coincida con tu total.</>}</p>
        {error&&<p role="alert">{error}</p>}
        {notice&&<p role="status">{notice}</p>}
      </aside>
    </form>}
  </div><StoreFooter/></>
}
