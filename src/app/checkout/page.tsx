'use client';
import { useState, useEffect } from 'react';
import { useCart } from '@/hooks/useCart';
import {openBoldCheckout} from '@/lib/boldSdk';
import Image from 'next/image';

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

export default function CheckoutPage() {
  const [methods,setMethods]=useState({bold:false,mercadopago:false,paypal:false});
  const [alternative,setAlternative]=useState(false);
  useEffect(()=>{fetch('/api/payments/options').then(r=>r.json()).then(setMethods).catch(()=>{})},[]);
  const [pricing, setPricing] = useState({ exchangeRate: 4100, colombiaShippingUsd: 5, internationalShippingUsd: 30 });

  useEffect(() => {
    Promise.all([
      fetch('/api/exchange-rate').then(r => r.json()),
      fetch('/api/settings?keys=shipping_colombia_usd,shipping_international_usd').then(r => r.json()),
    ]).then(([exchange, settings]) => {
      setPricing({
        exchangeRate: Number(exchange?.data?.usd_to_cop) || 4100,
        colombiaShippingUsd: Number(settings.shipping_colombia_usd ?? 5),
        internationalShippingUsd: Number(settings.shipping_international_usd ?? 30),
      });
    }).catch(() => {});
  }, []);

  const [step, setStep] = useState(2);
  const [cart, setCart] = useState<any[]>([]);
  const [country, setCountry] = useState('CO');
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState<any>(null);
  const [couponError, setCouponError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);
  const { cartId, setCustomerEmail, clearCart, removeItem: cartRemoveItem } = useCart();

  // Remove item from both local display state and persistent cart
  function removeItem(rawId: string) {
    const updated = cart.filter(i => {
      const itemId = i.line_id || i.id || i.product_id || i.product_url || '';
      return itemId !== rawId;
    });
    setCart(updated);
    // Update localStorage (useCart uses 'ltc_cart_v2' or 'ltc_cart')
    try {
      const stored = JSON.parse(localStorage.getItem('ltc_cart') || '[]');
      const filtered = stored.filter((i: any) => {
        const itemId = i.line_id || i.id || i.product_id || i.product_url || '';
        return itemId !== rawId;
      });
      localStorage.setItem('ltc_cart', JSON.stringify(filtered));
    } catch {}
    // Also tell useCart hook
    cartRemoveItem(rawId);
  }
  const [form, setForm] = useState({
    name: '', email: '', phone: '',
    line1: '', city: '', postal: '',
  });

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('ltc_cart') || '[]');
    setCart(stored);
  }, []);

  useEffect(() => {
    if (!marketingConsent || !cartId || cart.length === 0 || !/^\S+@\S+\.\S+$/.test(form.email)) return;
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
            productId: String(item.id || item.product_id),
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
  }, [cart, cartId, form.email, marketingConsent, setCustomerEmail]);

  const zone = COUNTRIES.find(c => c.code === country)?.zone || 'colombia';
  const shippingUsd = zone === 'colombia' ? pricing.colombiaShippingUsd : pricing.internationalShippingUsd;
  const subtotal = cart.reduce((s, i) => s + i.price_usd * i.quantity, 0);
  const discount = couponApplied
    ? couponApplied.type === 'percentage' ? subtotal * (couponApplied.value / 100)
    : couponApplied.type === 'fixed' ? Math.min(couponApplied.value, subtotal)
    : couponApplied.type === 'free_shipping' ? shippingUsd : 0
    : 0;
  const total = Math.max(0, subtotal + shippingUsd - discount);
  const provider=zone!=='colombia'?'paypal':methods.bold&&!alternative?'bold':'mercadopago';
  const subtotalCop=cart.reduce((s,i)=>s+Number(i.price_cop)*i.quantity,0);
  const discountCop=couponApplied?.type==='percentage'?Math.round(subtotalCop*couponApplied.value/100):Math.round(discount*pricing.exchangeRate);
  const totalCop=subtotalCop+Math.round(shippingUsd*pricing.exchangeRate)-discountCop;
  const display=(cop:number,usd:number)=>zone==='colombia'?'$'+cop.toLocaleString('es-CO')+' COP':'US$ '+usd.toFixed(2);

  const applyCoupon = async () => {
    setCouponError('');
    if (!coupon.trim()) return;
    // Prevent applying a second coupon — only one per order
    if (couponApplied) {
      setCouponError('Solo se puede aplicar un cupón por compra. Elimina el actual primero.');
      return;
    }
    try {
      const r = await fetch(`/api/coupons?code=${coupon.toUpperCase()}`);
      const data = await r.json();
      if (data.success) { setCouponApplied(data.data); setCouponError(''); }
      else setCouponError('Cupón no válido o expirado');
    } catch { setCouponError('Error al validar el cupón'); }
  };

  const handleSubmit = async () => {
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
          payment_provider:provider,expected_total:zone==='colombia'?totalCop:Number(total.toFixed(2)),
          customer: { name: form.name, email: form.email, phone: form.phone, country },
          shipping_address: {
            line1: form.line1, city: form.city, postal_code: form.postal,
            country: selectedCountry.name, country_code: country,
          },
          items: cart.map(i => ({ product_id: i.id, variant_id: i.variant_id || undefined, quantity: i.quantity, is_preventa: Boolean(i.is_preventa) })),
          coupon_code: couponApplied?.code || null,
          shipping_zone: zone,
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
      if(data.data.bold) await openBoldCheckout(data.data.bold);
      else if(data.data.payment_init_point) window.location.assign(data.data.payment_init_point);
      else setError('No se pudo abrir el pago.');
    } catch (e: any) {
      setError('Error de conexión. Por favor intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const inp = (field: string) => ({
    value: (form as any)[field],
    onChange: (e: any) => setForm(prev => ({ ...prev, [field]: e.target.value })),
    style: {
      width: '100%', background: '#F7F7F7', border: '1.5px solid #E8E8E8',
      borderRadius: 10, padding: '11px 13px', fontSize: 14,
      fontFamily: 'inherit', outline: 'none', color: '#111',
    },
  });

  if (cart.length === 0) return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'white', padding: 24 }}>
      <div style={{ textAlign: 'center', maxWidth: 360 }}>
        <img src="/logo.webp" alt="La Tienda de Comics" style={{ height: 64, objectFit: 'contain', margin: '0 auto 24px', display: 'block' }} />
        <div style={{ fontSize: 56, marginBottom: 16 }}>🛒</div>
        <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8, color: '#111' }}>Tu carrito está vacío</h2>
        <p style={{ fontSize: 14, color: '#888', marginBottom: 24 }}>¿Buscas algo en especial? Jarvis te ayuda a encontrarlo.</p>
        <a href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#CC0000', color: 'white', padding: '14px 32px', borderRadius: 14, textDecoration: 'none', fontWeight: 700, fontSize: 15 }}>
          <span>✦</span> Buscar con Jarvis →
        </a>
      </div>
    </main>
  );

  return (
    <main style={{ minHeight: '100vh', background: '#F7F7F7' }}>
      {/* Header */}
      <div style={{ background: 'white', borderBottom: '1px solid #E8E8E8', padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <a href="/" style={{ color: '#555', fontSize: 13, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
          ← Volver
        </a>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <img src="/logo.webp" alt="La Tienda de Comics" style={{ height: 28, objectFit: 'contain', margin: '0 auto' }} />
        </div>
        <div style={{ width: 60 }} />
      </div>

      {/* Steps */}
      <div style={{ display: 'flex', background: 'white', borderBottom: '1px solid #E8E8E8' }}>
        {['Producto', 'Datos', 'Pago'].map((s, i) => (
          <div key={s} style={{
            flex: 1, padding: '10px 4px', textAlign: 'center',
            fontSize: 11, fontWeight: 700,
            color: i + 1 === step ? '#111' : i + 1 < step ? '#CC0000' : '#999',
            borderBottom: `2px solid ${i + 1 === step ? '#0D0D0D' : i + 1 < step ? '#CC0000' : 'transparent'}`,
          }}>{s}</div>
        ))}
      </div>

      <div style={{ maxWidth: 580, margin: '0 auto', padding: '16px 16px 80px', display: 'flex', flexDirection: 'column', gap: 12 }}>

        {/* Order summary */}
        <div style={{ background: 'white', border: '1px solid #E8E8E8', borderRadius: 14, padding: 14 }}>
          {cart.map((item, i) => (
            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', paddingBottom: i < cart.length - 1 ? 12 : 0, marginBottom: i < cart.length - 1 ? 12 : 0, borderBottom: i < cart.length - 1 ? '1px solid #F0F0F0' : 'none' }}>
              <div style={{ width: 44, height: 60, background: '#F7F7F7', borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0, overflow: 'hidden' }}>
                {item.image_url ? <img src={item.image_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" /> : '📚'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.3 }}>{item.title?.slice(0, 45)}</div>
                {item.variant_title && <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>{item.variant_title}</div>}
                <div style={{ fontSize: 10, color: '#999', marginTop: 2 }}>✦ Jarvis IA</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#CC0000' }}>{display(item.price_cop,item.price_usd)}</div>
                  <button
                    onClick={() => {
                      const updated = cart.filter((_, j) => j !== i);
                      setCart(updated);
                      try { localStorage.setItem('ltc_cart', JSON.stringify(updated)); } catch {}
                      // Sync useCart hook
                      const itemId = item.line_id || item.id || item.product_id || item.product_url;
                      if (itemId) cartRemoveItem(itemId);
                    }}
                    style={{ background: '#f5f5f5', border: 'none', color: '#CC0000', fontSize: 14, cursor: 'pointer', padding: '6px 10px', lineHeight: 1, borderRadius: 8, fontWeight: 700 }}
                  >✕</button>
                </div>
              </div>
              <div style={{ fontSize: 12, color: '#999' }}>× {item.quantity}</div>
            </div>
          ))}
        </div>

        {/* Contact */}
        <div style={{ background: 'white', border: '1px solid #E8E8E8', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Datos de contacto</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>Nombre *</label>
              <input {...inp('name')} placeholder="Juan García" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>Celular</label>
              <input {...inp('phone')} placeholder="+57 300..." />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>Email *</label>
            <input {...inp('email')} type="email" placeholder="tu@email.com" />
          </div>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, marginTop: 12, color: '#666', fontSize: 11, lineHeight: 1.45, cursor: 'pointer' }}>
            <input type="checkbox" checked={marketingConsent} onChange={event => setMarketingConsent(event.target.checked)} style={{ width: 16, height: 16, marginTop: 1, accentColor: '#CC0000', flexShrink: 0 }} />
            Quiero recibir recordatorios sobre este carrito y novedades de la tienda. Puedo cancelar en cualquier momento.
          </label>
        </div>

        {/* Address */}
        <div style={{ background: 'white', border: '1px solid #E8E8E8', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Dirección de envío</div>
          <div style={{ marginBottom: 10 }}>
            <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>País *</label>
            <select value={country} onChange={e => setCountry(e.target.value)}
              style={{ width: '100%', background: '#F7F7F7', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '11px 13px', fontSize: 14, fontFamily: 'inherit', outline: 'none' }}>
              {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </div>
          <div style={{ marginBottom: 10 }}>
            <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>Dirección *</label>
            <input {...inp('line1')} placeholder="Calle 45 #23-10, Apto 302" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>Ciudad *</label>
              <input {...inp('city')} placeholder="Bogotá" />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>Código postal</label>
              <input {...inp('postal')} placeholder="110111" />
            </div>
          </div>
        </div>

        {/* Shipping */}
        <div style={{ background: 'white', border: '1px solid #E8E8E8', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Opción de envío</div>
          {[
            { z: 'colombia', label: '🇨🇴 Colombia', sub: 'Envío internacional · 6–10 días', price: `$${Math.round(pricing.colombiaShippingUsd * pricing.exchangeRate).toLocaleString('es-CO')} COP` },
            { z: 'international', label: '🌎 Internacional', sub: 'USPS Priority · 8–12 días', price: `$${pricing.internationalShippingUsd.toFixed(2)} USD` },
          ].map(opt => (
            <div key={opt.z} onClick={() => {
              const match = COUNTRIES.find(c => c.zone === opt.z && c.code !== 'OTHER');
              if (match) setCountry(match.code);
            }} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: 13,
              border: `1.5px solid ${zone === opt.z ? '#0D0D0D' : '#E8E8E8'}`,
              borderRadius: 11, cursor: 'pointer', marginBottom: 8,
              background: zone === opt.z ? '#F7F7F7' : 'white',
              transition: 'all .15s',
            }}>
              <input type="radio" readOnly checked={zone === opt.z} style={{ accentColor: '#0D0D0D', width: 16, height: 16 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{opt.label}</div>
                <div style={{ fontSize: 11, color: '#999', marginTop: 1 }}>{opt.sub}</div>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{opt.price}</div>
            </div>
          ))}
        </div>

        {/* Coupon */}
        <div style={{ background: 'white', border: '1px solid #E8E8E8', borderRadius: 14, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Cupón de descuento</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={coupon} onChange={e => setCoupon(e.target.value.toUpperCase())}
              placeholder="Ej: COMICS10"
              style={{ flex: 1, background: '#F7F7F7', border: '1.5px solid #E8E8E8', borderRadius: 10, padding: '11px 13px', fontSize: 14, fontFamily: 'inherit', outline: 'none' }}
            />
            <button onClick={applyCoupon} style={{ padding: '11px 18px', background: '#0D0D0D', border: 'none', borderRadius: 10, color: 'white', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
              Aplicar
            </button>
          </div>
          {couponError && <p style={{ fontSize: 12, color: '#CC0000', marginTop: 6 }}>{couponError}</p>}
          {couponApplied && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '6px 10px' }}>
              <p style={{ fontSize: 12, color: '#15803d', fontWeight: 600 }}>✓ Cupón aplicado: -{couponApplied.type === 'percentage' ? `${couponApplied.value}%` : `$${couponApplied.value}`}</p>
              <button onClick={() => { setCouponApplied(null); setCoupon(''); }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: '#CC0000', fontWeight: 700, fontFamily: 'inherit' }}>✕ Quitar</button>
            </div>
          )}
        </div>

        {/* Total */}
        <div style={{ background: 'white', border: '1px solid #E8E8E8', borderRadius: 14, padding: 16 }}>
          {[
            { l: 'Subtotal', v: display(subtotalCop,subtotal) },
            { l: `Envío ${zone === 'colombia' ? 'Colombia' : 'Internacional'}`, v: zone === 'colombia' ? `$${Math.round(shippingUsd * pricing.exchangeRate).toLocaleString('es-CO')} COP` : `$${shippingUsd.toFixed(2)} USD` },
            ...(discount > 0 ? [{ l: 'Descuento', v: '-'+display(discountCop,discount) }] : []),
          ].map(row => (
            <div key={row.l} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 13, color: '#999' }}>
              <span>{row.l}</span><span>{row.v}</span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17, fontWeight: 700, paddingTop: 12, borderTop: '1.5px solid #E8E8E8', marginTop: 8 }}>
            <span>Total</span>
            <span style={{ color: '#CC0000' }}>{display(totalCop,total)}</span>
          </div>
          <div style={{ fontSize: 11, color: '#999', textAlign: 'right', marginTop: 4 }}>

          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{ background: '#fff0f0', border: '1px solid #ffc0c0', borderRadius: 10, padding: '12px 14px', fontSize: 13, color: '#CC0000' }}>
            {error}
          </div>
        )}

         {zone==='colombia' && methods.bold && methods.mercadopago && <label>Medio de pago <select value={alternative?'mp':'card'} onChange={e=>setAlternative(e.target.value==='mp')}><option value="card">Tarjeta y otros medios</option><option value="mp">Mercado Pago</option></select></label>}
        {!methods[provider]&&<p>El pago para este destino aún no está habilitado.</p>}
        <button onClick={handleSubmit} disabled={loading||!methods[provider]} style={{
          width: '100%', padding: 17, background: loading ? '#888' : '#CC0000',
          border: 'none', color: 'white', fontSize: 16, fontWeight: 800,
          borderRadius: 14, fontFamily: 'inherit', cursor: loading ? 'default' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          boxShadow: '0 4px 16px rgba(204,0,0,.28)',
        }}>
          {loading ? 'Procesando...' : (
            <>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
              Comprar
            </>
          )}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontSize: 11, color: '#999' }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
          Pago 100% seguro · SSL · Datos encriptados
        </div>
      </div>
    </main>
  );
}
