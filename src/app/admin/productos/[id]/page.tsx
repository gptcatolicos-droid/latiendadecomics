'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {sale} from '@/lib/merchandising';
import Link from 'next/link';
import { calculateProductSeoScore, getSeoColor } from '@/lib/seo-score';
import ProductCommercePanels from '@/components/admin/ProductCommercePanels';

function calcFinalPrice(priceUsd: number, marginPercent: number, exchangeRate = 4100) {
  if (!priceUsd || priceUsd <= 0) return { usd: 0, cop: 0 };
  const withMargin = priceUsd * (1 + marginPercent / 100);
  const withFee = withMargin;
  const usd = Math.round(withFee * 100) / 100;
  return { usd, cop: Math.round(usd * exchangeRate) };
}

export default function ProductEditorPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const isNew = id === 'nuevo';

  const [original,setOriginal]=useState<any>(null);
  const [manualCop,setManualCop]=useState('');
  const [form, setForm] = useState<any>({
    title: '', description: '', price_usd: '', price_old_usd: '',
    universe:'',stock: 1, status: 'draft', category: 'comics',
    supplier: 'manual', supplier_url: '', affiliate_url: '',
    publisher: '', franchise: '', meta_title: '', meta_description: '', tags: [],
    discount_percent:0, delivery_type: '8-15', margin_percent: 48, custom_delivery_days: '', custom_delivery_desc: '',
    preventa_enabled: false, preventa_percent: 25, preventa_launch_date: '',
    installments_enabled: false, installments_options: [3, 6],
    show_coupon_banner: false,
  });
  const [images, setImages] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [proposal,setProposal]=useState<any>(null);
  const [keywords,setKeywords]=useState('');
  const [aiLoading, setAiLoading] = useState('');
  const [exchangeRate, setExchangeRate] = useState(4100);
  const fileRef = useRef<HTMLInputElement>(null);
  // Facebook posting
  const [fbPosting, setFbPosting] = useState(false);
  const [fbResult, setFbResult] = useState<any>(null);
  const [fbTargets, setFbTargets] = useState({ page: true, group_comics: true, group_subastas: true });

  useEffect(() => {
    fetch('/api/exchange-rate').then(r => r.json()).then(d => {
      const rate = d.data?.usd_to_cop || d.usd_to_cop;
      if (rate) setExchangeRate(rate);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isNew) {
      fetch(`/api/products/${id}`).then(r => r.json()).then(d => {
        if (d.success) {
          const data = {...d.data};
          if(data.discount_percent){
            data.price_cop=data.price_old_cop;
            data.price_usd=data.price_old_usd;
            data.price_old_usd='';
          }
          setOriginal(data);
          setManualCop(data.fixed_cop && data.price_cop>0?String(data.price_cop):'');
          const basePrice = data.price_usd_original || data.price_usd || '';
          setForm((prev: any) => ({
            ...prev, ...data,
            price_usd: basePrice,
            margin_percent: data.margin_percent ?? 15,
            preventa_percent: data.preventa_percent ?? 25,
            installments_options: data.installments_options || [3, 6],
          }));
          setKeywords((data.seo_keywords||[]).join(', '));
          setImages(data.images || []);
        }
      });
    }
  }, [id]);

  const set = (field: string) => (e: any) => setForm((f: any) => ({ ...f, [field]: e.target.value }));
  const inp = (field: string, ph?: string) => ({ value: form[field] ?? '', onChange: set(field), placeholder: ph || '' });

  const S: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #e0e0e0', borderRadius: 9, fontSize: 13, fontFamily: 'inherit', outline: 'none', background: '#fff', boxSizing: 'border-box' };
  const L: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: '#666', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 5 };

  const priceUsdRaw = parseFloat(form.price_usd) || 0;
  const marginPct = parseFloat(form.margin_percent) || 15;
  const computed=calcFinalPrice(priceUsdRaw,marginPct,exchangeRate);
  const samePrice=original && !original.fixed_cop && !manualCop && priceUsdRaw===Number(original.price_usd_original||original.price_usd) && marginPct===Number(original.margin_percent??15);
  const listCop=samePrice?Number(original.price_cop):manualCop?Math.round(Number(manualCop)):computed.cop;
  const listUsd=samePrice?Number(original.price_usd):manualCop?Math.round(listCop/exchangeRate*100)/100:computed.usd;
  const {price_cop:finalCop,price_usd:finalUsd}=sale(listCop,listUsd,form.discount_percent||0);
  const preventaDeposit = finalCop > 0 ? Math.round(finalCop * (form.preventa_percent / 100)) : 0;
  const installment3 = finalCop > 0 ? Math.round(finalCop / 3) : 0;
  const installment6 = finalCop > 0 ? Math.round(finalCop / 6) : 0;

  async function save() {
    if(uploading){alert("Espera a que terminen de subir las fotos.");return}
    if(form.status==='published'&&!(finalCop>0&&finalUsd>0)){alert('Revisa el precio de venta');return}
    setSaving(true); setSaved(false);
    const payload = {
      ...form,
      supplier_url:form.supplier==='manual'?'':form.supplier_url,
      universe:form.universe||null,
      seo_keywords: Array.from(new Set(keywords.split(',').map(k=>k.trim()).filter(Boolean))).slice(0,20),
      price_usd: listUsd || priceUsdRaw,
      price_usd_original: priceUsdRaw,
      price_cop: listCop, fixed_cop: Boolean(manualCop),
      images: images.map((img, i) => ({ ...img, sort_order: i, is_primary: i === 0, alt: `La Tienda de Comics - ${form.title}` })),
    };
    const res = await fetch(isNew ? '/api/products' : `/api/products/${id}`, { method: isNew ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await res.json();
    setSaving(false);
    if(!data.success)alert(data.error||'No se pudo guardar');
    if (data.success) { setSaved(true); setTimeout(() => setSaved(false), 3000); if (isNew && data.data?.id) router.push(`/admin/productos/${data.data.id}`); }
  }

  async function uploadImages(files: FileList | null) {
    if(!files?.length)return;
    if(images.length+files.length>5){alert('Máximo cinco fotos por ficha.');return}
    const fd=new FormData();
    Array.from(files).forEach(file=>fd.append('files',file));
    setUploading(true);
    try{
      const res=await fetch('/api/upload',{method:'POST',body:fd});
      const data=await res.json();
      if(!res.ok){alert(data.error||'No se pudieron subir las fotos');return}
      setImages(prev=>[...prev,...data.data.map((img:any)=>({url:img.url,id:img.url}))]);
    }catch{alert('No se pudieron subir las fotos.')}
    finally{setUploading(false);if(fileRef.current)fileRef.current.value=''}
  }

  function addImageUrl(url: string) {
    url=url.trim();
    if (!url || images.length >= 5 || uploading) return;
    try{
      const link=new URL(url);
      if(link.protocol!=='https:'||link.username||link.password)throw Error();
    }catch{alert('Pega una URL directa de imagen que empiece por https://');return}
    if(images.some(i=>i.url===url)){alert('Esa imagen ya está en la ficha.');return}
    setImages(prev => [...prev, { id: Date.now().toString(), url, alt: '', is_primary: prev.length === 0, sort_order: prev.length }]);
    setNewImageUrl('');
  }

  async function generateAI(field:string) {
    if(!form.title?.trim()||aiLoading)return;
    setAiLoading(field);
    try {
      const {title,publisher,author,isbn,category,franchise,year,description}=form;
      const res=await fetch('/api/admin/seo',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({field,title,publisher,author,isbn,category,franchise,year,description:description?.slice(0,5000)})});
      const result=await res.json();
      if(!res.ok)throw Error(result.error);
      if(field==='all')setProposal(result.data);
      else if(field==='seo_keywords')setKeywords(result.text);
      else setForm((f:any)=>({...f,[field]:field==='tags'?result.text.split(', '):result.text}));
    } catch(e){alert(e instanceof Error?e.message:'No se pudo generar la ficha.')}
    finally{setAiLoading('')}
  }

  // Helper functions — NOT React components (avoids remount/focus-loss bug)
  function AIBtn({ field }: { field: string }) {
    return (
      <button onClick={() => generateAI(field)} disabled={!!aiLoading || !form.title} style={{ padding: '8px 12px', background: '#f5f5f5', border: 'none', borderRadius: 8, fontSize: 11, color: aiLoading === field ? '#CC0000' : '#555', cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', flexShrink: 0 }}>
        {aiLoading === field ? '...' : '✦ IA'}
      </button>
    );
  }

  const toggleStyle = (val: boolean) => ({ width: 44, height: 24, borderRadius: 12, background: val ? '#CC0000' : '#D0D0D0', position: 'relative' as const, transition: 'background .2s', flexShrink: 0, cursor: 'pointer' });
  const knobStyle = (val: boolean) => ({ position: 'absolute' as const, top: 2, left: val ? 22 : 2, width: 20, height: 20, background: '#fff', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,.2)', transition: 'left .2s' });

  return (
    <div style={{ padding: '28px 32px', maxWidth: 780 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <Link href="/admin/productos" style={{ color: '#888', textDecoration: 'none', fontSize: 13 }}>← Volver</Link>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: '#111' }}>{isNew ? 'Nuevo producto' : 'Editar producto'}</h1>
        {saved && <span style={{ marginLeft: 'auto', fontSize: 13, color: '#15803d', fontWeight: 600, background: '#f0fdf4', padding: '6px 14px', borderRadius: 20 }}>✓ Guardado</span>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

        {/* INFO BÁSICA */}
        <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111', marginBottom: 16 }}>Información básica</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div><label style={L}>Universo</label>
              <select style={S} value={form.universe||''} onChange={set('universe')}>
                <option value="">Por clasificar</option><option>DC</option><option>Marvel</option>
              </select>
            </div>
            <div><label style={L}>Título o referencia original *</label><div style={{display:'flex',gap:8}}><input {...inp('title')} style={S}/><AIBtn field="title"/></div></div>
            <button type="button" disabled={!!aiLoading||!form.title?.trim()} onClick={()=>generateAI('all')} style={{padding:13,background:'#c91924',color:'white',border:0,borderRadius:10,fontWeight:700,cursor:'pointer'}}>
              {aiLoading==='all'?'Preparando propuesta…':'Generar ficha completa con OpenAI'}
            </button>
            {proposal&&<section style={{background:'#fafafa',padding:16,borderRadius:12,lineHeight:1.6,overflowWrap:'anywhere'}}>
              <strong>Propuesta para revisar</strong>
              {Object.entries({universe:'Universo',title:'Título',description:'Descripción',meta_title:'Título SEO',meta_description:'Descripción SEO',seo_keywords:'Palabras clave',tags:'Etiquetas'}).map(([key,label])=><p key={key} style={{margin:'10px 0'}}><b>{label}</b><br/>{Array.isArray(proposal[key])?proposal[key].join(', '):proposal[key]}</p>)}
              <p>Comprueba la edición y el idioma. Aplicar reemplaza estos campos. La ficha solo se guarda al pulsar Guardar.</p>
              <button type="button" style={{padding:10,marginRight:12}} onClick={()=>{setKeywords(proposal.seo_keywords.join(', '));setForm((f:any)=>({...f,...proposal,universe:proposal.universe==='Revisar'?'':proposal.universe}));setProposal(null)}}>Aplicar y editar</button>
              <button type="button" style={{padding:10}} onClick={()=>setProposal(null)}>Descartar</button>
            </section>}
            <div>
              <label style={L}>Descripción</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <textarea {...inp('description')} rows={4} style={{ ...S, resize: 'vertical' }} />
                <AIBtn field="description" />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div><label style={L}>Stock</label><input type="number" {...inp('stock')} style={S} /></div>
              <div>
                <label style={L}>Estado</label>
                <select value={form.status || 'draft'} onChange={set('status')} style={S}>
                  <option value="published">Publicado</option><option value="draft">Borrador</option>
                </select>
              </div>
              <div>
                <label style={L}>Categoría</label>
                <select value={form.category || 'comics'} onChange={set('category')} style={S}>
                  <option value="comics">Cómics</option><option value="libros">Libros</option><option value="manga">Manga</option><option value="novela_grafica">Novelas gráficas</option>
                </select>
              </div>
              <div>
                <label style={L}>Proveedor</label>
                <select value={form.supplier || 'manual'} onChange={set('supplier')} style={S}>
                  <option value="manual">Producto propio</option><option value="amazon">Amazon</option>
                  <option value="midtown">Midtown Comics</option><option value="cheapgraphicnovels">Cheap Graphic Novels</option>
                </select>
              </div>
              <div><label style={L}>Editorial</label><input {...inp('publisher')} style={S} /></div>
              <div><label style={L}>Franquicia</label><input {...inp('franchise')} style={S} /></div>
            </div>
            {form.supplier==='manual'?<p>Producto propio · Solo necesitas los datos de tu edición, existencias, fotos y precio.</p>:<div><label style={L}>URL proveedor</label><input {...inp('supplier_url', 'https://...')} style={S} /></div>}
            {original?.slug && <p style={{overflowWrap:'anywhere'}}>URL permanente · <a href={'/producto/'+original.slug}>/producto/{original.slug}</a></p>}
            {(form.supplier === 'amazon' || (form.supplier_url || '').includes('amazon')) && (
              <div>
                <label style={L}>🔗 Link afiliado Amazon <span style={{ color: '#f97316', textTransform: 'none', fontSize: 10 }}>incluye tu tag</span></label>
                <input {...inp('affiliate_url', 'https://www.amazon.com/dp/ASIN?tag=tu-tag')} style={S} />
              </div>
            )}
          </div>
        </div>

        {/* PRECIO Y MARGEN */}
        <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111', marginBottom: 16 }}>Precio y margen</h2>
          <label style={L}>Precio final en COP · prioridad sobre el cálculo automático</label>
          <input style={S} type="number" min="1" value={manualCop} placeholder="Automático" onChange={e=>setManualCop(e.target.value)}/>
          <p>Colombia $ {finalCop.toLocaleString('es-CO')} · Internacional US$ {finalUsd.toFixed(2)}</p>
          <button type="button" onClick={()=>{setOriginal(null);setManualCop('')}}>Calcular desde el costo</button>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={L}>Precio base USD (proveedor) * <span style={{ color: '#aaa', fontSize: 9, textTransform: 'none' }}>sin margen</span></label>
                <input type="number" step="0.01" {...inp('price_usd', '34.99')} style={S} />
              </div>
              <div>
                <label style={L}>Margen % <span style={{ color: '#aaa', fontSize: 10, textTransform: 'none' }}>default 48</span></label>
                <input type="number" step="1" value={form.margin_percent ?? 15} onChange={e => setForm((f: any) => ({ ...f, margin_percent: parseFloat(e.target.value) || 15 }))} style={S} />
              </div>
            </div>
            {priceUsdRaw > 0 && (
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, color: '#166534', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 8 }}>Precio final al cliente</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, fontSize: 12 }}>
                  <div><div style={{ color: '#888' }}>Base</div><div style={{ fontWeight: 700 }}>${priceUsdRaw.toFixed(2)} USD</div></div>
                  <div><div style={{ color: '#888' }}>+ {marginPct}% margen</div><div style={{ fontWeight: 700 }}>${(priceUsdRaw * (1 + marginPct / 100)).toFixed(2)} USD</div></div>
                  <div><div style={{ color: '#888' }}>Venta USD</div><div style={{ fontWeight: 700, color: '#CC0000' }}>${finalUsd.toFixed(2)} USD</div></div>
                </div>
                <div style={{ marginTop: 10, padding: '8px 0 0', borderTop: '1px solid #bbf7d0', fontSize: 14, fontWeight: 800, color: '#CC0000' }}>
                  ${finalCop.toLocaleString('es-CO')} COP (~TRM {exchangeRate.toLocaleString()})
                </div>
              </div>
            )}
            <div>
              <label style={L}>Descuento (%)</label>
              <input style={S} type="number" min="0" max="99" step="1" value={form.discount_percent||0} onChange={e=>setForm({...form,discount_percent:Number(e.target.value)})}/>
              {form.discount_percent>0 && <p>Antes <s>${listCop.toLocaleString('es-CO')}</s> · Ahora ${finalCop.toLocaleString('es-CO')} COP</p>}
              {form.price_old_usd && !form.discount_percent && <><label style={L}>Precio tachado USD <span style={{ color: '#aaa', textTransform: 'none', fontSize: 10 }}>(opcional)</span></label>
              <input type="number" step="0.01" {...inp('price_old_usd', 'ej. 49.99')} style={S} /></>}
            </div>
          </div>
        </div>

        {/* ENTREGA */}
        <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111', marginBottom: 16 }}>Tipo de entrega</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
            {[
              ...['3-8','8-15','15-30'].map(v=>({v,icon:'',label:v+' días hábiles',sub:'Desde el lanzamiento en preventa'})),
              { v: 'standard', icon: '📦', label: 'Envío estándar', sub: '6-10 días hábiles · USPS/DHL' },
              { v: 'immediate', icon: '⚡', label: 'Entrega inmediata', sub: '2-4 días · Solo Colombia' },
              { v: 'custom', icon: '✏️', label: 'Personalizado', sub: 'Define el tiempo tú mismo' },
            ].map(opt => (
              <label key={opt.v} style={{ cursor: 'pointer', border: `2px solid ${form.delivery_type === opt.v ? '#CC0000' : '#e0e0e0'}`, borderRadius: 10, padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'flex-start', background: form.delivery_type === opt.v ? '#fff5f5' : '#fff' }}>
                <input type="radio" name="delivery_type" value={opt.v} checked={form.delivery_type === opt.v} onChange={set('delivery_type')} style={{ marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{opt.icon} {opt.label}</div>
                  <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{opt.sub}</div>
                </div>
              </label>
            ))}
          </div>
          {form.delivery_type === 'custom' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
              <div>
                <label style={L}>Tiempo de entrega <span style={{ color: '#aaa', fontSize: 10 }}>ej. 15-20 días hábiles</span></label>
                <input {...inp('custom_delivery_days', 'ej. 15-20 días hábiles')} style={S} />
              </div>
              <div>
                <label style={L}>Descripción <span style={{ color: '#aaa', fontSize: 10 }}>ej. Envío desde China</span></label>
                <input {...inp('custom_delivery_desc', 'ej. Envío directo desde China')} style={S} />
              </div>
            </div>
          )}
        </div>

        {/* PREVENTA */}
        <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111', marginBottom: 16 }}>Preventa</h2>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', cursor: 'pointer' }} onClick={() => setForm((f: any) => ({ ...f, preventa_enabled: !f.preventa_enabled }))}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#111' }}>Activar preventa</div>
              <div style={{ fontSize: 11, color: '#aaa', marginTop: 2 }}>Aparece botón de preventa en el buy box — separa con un % del valor</div>
            </div>
            <div style={toggleStyle(form.preventa_enabled)}><div style={knobStyle(form.preventa_enabled)} /></div>
          </div>
          {form.preventa_enabled && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #f0f0f0', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={L}>% depósito inicial <span style={{ color: '#aaa', fontSize: 10 }}>default 25</span></label>
                  <input type="number" step="5" min="10" max="100" value={form.preventa_percent} onChange={e => setForm((f: any) => ({ ...f, preventa_percent: parseInt(e.target.value) || 25 }))} style={S} />
                </div>
                <div>
                  <label style={L}>Fecha de lanzamiento</label>
                  <input type="date" {...inp('preventa_launch_date')} style={S} />
                </div>
              </div>
              {finalCop > 0 && (
                <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
                  <div style={{ fontWeight: 700, color: '#9a3412', marginBottom: 6 }}>Preview preventa</div>
                  <div style={{ color: '#c2410c' }}>Depósito hoy ({form.preventa_percent}%): <strong>${preventaDeposit.toLocaleString('es-CO')} COP</strong></div>
                  <div style={{ color: '#c2410c', marginTop: 3 }}>Al recibir: <strong>${(finalCop - preventaDeposit).toLocaleString('es-CO')} COP</strong></div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* CUOTAS — solo figuras */}
        {form.category === 'figuras' && (
          <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111', marginBottom: 16 }}>Pago en cuotas</h2>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', cursor: 'pointer' }} onClick={() => setForm((f: any) => ({ ...f, installments_enabled: !f.installments_enabled }))}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#111' }}>Activar cuotas</div>
                <div style={{ fontSize: 11, color: '#aaa', marginTop: 2 }}>Solo para figuras — el despacho se hace al completar el pago total</div>
              </div>
              <div style={toggleStyle(form.installments_enabled)}><div style={knobStyle(form.installments_enabled)} /></div>
            </div>
            {form.installments_enabled && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #f0f0f0', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={L}>Opciones de cuotas</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {[3, 6, 12].map(n => (
                      <label key={n} onClick={e => { e.stopPropagation(); const opts = form.installments_options || []; setForm((f: any) => ({ ...f, installments_options: opts.includes(n) ? opts.filter((x: number) => x !== n) : [...opts, n].sort((a: number, b: number) => a - b) })); }} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', padding: '8px 16px', border: `2px solid ${(form.installments_options || []).includes(n) ? '#CC0000' : '#e0e0e0'}`, borderRadius: 8, fontSize: 13, fontWeight: 600, background: (form.installments_options || []).includes(n) ? '#fff5f5' : '#fff' }}>
                        {n} cuotas
                      </label>
                    ))}
                  </div>
                </div>
                {finalCop > 0 && (
                  <div style={{ background: '#f8f8f8', borderRadius: 8, padding: '10px 14px', fontSize: 12, display: 'flex', gap: 20 }}>
                    {(form.installments_options || []).includes(3) && <div><span style={{ color: '#888' }}>3 cuotas: </span><strong>${installment3.toLocaleString('es-CO')} COP/mes</strong></div>}
                    {(form.installments_options || []).includes(6) && <div><span style={{ color: '#888' }}>6 cuotas: </span><strong>${installment6.toLocaleString('es-CO')} COP/mes</strong></div>}
                  </div>
                )}
                <div style={{ background: '#fef9c3', border: '1px solid #fde047', borderRadius: 8, padding: '8px 12px', fontSize: 11, color: '#713f12' }}>
                  ⚠ La figura se despacha únicamente cuando se complete el 100% del pago. Ver <a href="/terminos" target="_blank" style={{ color: '#CC0000' }}>Términos y condiciones</a>.
                </div>
              </div>
            )}
          </div>
        )}

        {/* CUPÓN */}
        <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111', marginBottom: 16 }}>Cupón de descuento</h2>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', cursor: 'pointer' }} onClick={() => setForm((f: any) => ({ ...f, show_coupon_banner: !f.show_coupon_banner }))}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#111' }}>Mostrar banner de cupón activo en este producto</div>
              <div style={{ fontSize: 11, color: '#aaa', marginTop: 2 }}>Aparece el cupón activo del sistema en la página del producto</div>
            </div>
            <div style={toggleStyle(form.show_coupon_banner)}><div style={knobStyle(form.show_coupon_banner)} /></div>
          </div>
        </div>

        {/* IMÁGENES */}
        <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111' }}>Imágenes ({images.length}/5)</h2>
            <div style={{ display: 'flex', gap: 7 }}>
              <Link href="/admin/media" style={{ padding: '7px 12px', background: '#f5f5f5', border: '1px solid #e5e5e5', borderRadius: 8, color: '#555', fontSize: 11, fontWeight: 600, textDecoration: 'none' }}>Biblioteca</Link>
              {images.length < 5 && <button onClick={() => fileRef.current?.click()} disabled={uploading} style={{ padding: '7px 14px', background: '#0D0D0D', border: 'none', borderRadius: 8, color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>{uploading ? '...' : 'Subir fotos'}</button>}
            </div>
            <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>uploadImages(e.target.files)} style={{ display: 'none' }} />
          </div>
          <p style={{fontSize:13,marginBottom:10}}>Sube hasta cinco fotos o agrega enlaces HTTPS directos. La primera será la portada. Los enlaces externos dependen del sitio de origen.</p>
          {images.length < 5 && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input value={newImageUrl} onChange={e => setNewImageUrl(e.target.value)} onKeyDown={e => e.key === 'Enter' && addImageUrl(newImageUrl)} placeholder="O pega URL de imagen..." style={{ ...S, flex: 1 }} />
              <button onClick={() => addImageUrl(newImageUrl)} style={{ padding: '10px 14px', background: '#f5f5f5', border: 'none', borderRadius: 9, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>+ Agregar</button>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
            {images.map((img, i) => (
              <div key={img.id || i} style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', border: `2px solid ${i === 0 ? '#CC0000' : '#e0e0e0'}`, aspectRatio: '3/4', background: '#f7f7f7' }}>
                <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                {i === 0 && <div style={{ position: 'absolute', top: 4, left: 4, background: '#CC0000', color: 'white', fontSize: 8, fontWeight: 700, padding: '2px 5px', borderRadius: 4 }}>Principal</div>}
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,.6)', display: 'flex', gap: 3, padding: 4 }}>
                  {i !== 0 && <button onClick={() => setImages(prev => { const n = [...prev]; const [item] = n.splice(i, 1); return [item, ...n]; })} style={{ flex: 1, background: 'rgba(255,255,255,.2)', border: 'none', color: 'white', fontSize: 8, borderRadius: 3, cursor: 'pointer', padding: '3px 0' }}>★</button>}
                  <button onClick={() => setImages(prev => prev.filter((_, j) => j !== i))} style={{ flex: 1, background: 'rgba(204,0,0,.8)', border: 'none', color: 'white', fontSize: 8, borderRadius: 3, cursor: 'pointer', padding: '3px 0' }}>✕</button>
                </div>
              </div>
            ))}
            {Array.from({ length: 5 - images.length }).map((_, i) => (
              <div key={`e${i}`} onClick={() => fileRef.current?.click()} style={{ aspectRatio: '3/4', border: '2px dashed #e0e0e0', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#ccc', fontSize: 22, background: '#fafafa' }}>+</div>
            ))}
          </div>
        </div>

        <ProductCommercePanels productId={id} isNew={isNew} />

        {/* SEO */}
        <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
          {/* SEO Score header */}
          {(() => {
            const score = calculateProductSeoScore({ ...form, images });
            const color = getSeoColor(score.grade);
            return (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111', flex: 1 }}>SEO</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {/* Score ring */}
                  <div style={{ width: 44, height: 44, borderRadius: '50%', background: `${color}18`, border: `3px solid ${color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color, lineHeight: 1 }}>{score.total}</span>
                    <span style={{ fontSize: 8, color, fontWeight: 700 }}>{score.grade}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#6b7280' }}>
                    <div style={{ fontWeight: 600, color }}>Score SEO: {score.grade}</div>
                    <div>{score.items.filter(i => i.passed).length}/{score.items.length} checks</div>
                  </div>
                </div>
              </div>
            );
          })()}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={L}>Meta título <span style={{ color: '#aaa', fontSize: 10 }}>{(form.meta_title || '').length}/60</span></label>
              <div style={{ display: 'flex', gap: 8 }}><input {...inp('meta_title')} style={{ ...S, flex: 1 }} maxLength={60} /><AIBtn field="meta_title" /></div>
            </div>
            <div>
              <label style={L}>Meta descripción <span style={{ color: '#aaa', fontSize: 10 }}>{(form.meta_description || '').length}/155</span></label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><textarea {...inp('meta_description')} rows={3} style={{ ...S, resize: 'none', flex: 1 }} maxLength={155} /><AIBtn field="meta_description" /></div>
            </div>

            <div><label style={L}>Palabras clave SEO separadas por comas</label>
              <p>Se añaden al guardar «tienda comics», «tienda comics online», «tienda comics Colombia» y búsquedas del título y universo.</p>
              <p>H1 · {form.title} - La Tienda de Comics</p>
              <div style={{display:'flex',gap:8}}><textarea style={S} rows={3} value={keywords} onChange={e=>setKeywords(e.target.value)}/><AIBtn field="seo_keywords"/></div>
            </div>
            {/* SEO checklist */}
            {(() => {
              const score = calculateProductSeoScore({ ...form, images });
              const failed = score.items.filter(i => !i.passed);
              if (!failed.length) return <div style={{ fontSize: 12, color: '#16a34a', fontWeight: 600 }}>✅ Todos los checks SEO pasados</div>;
              return (
                <div style={{ background: '#fafafa', borderRadius: 8, padding: '10px 12px', border: '1px solid #f0f0f0' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#374151', marginBottom: 8 }}>⚠️ Mejoras SEO pendientes</div>
                  {failed.map((item, i) => (
                    <div key={i} style={{ fontSize: 11, color: '#6b7280', marginBottom: 4, display: 'flex', gap: 6 }}>
                      <span style={{ color: '#f59e0b' }}>○</span>
                      <span><b>{item.label}</b>{item.tip ? ` — ${item.tip}` : ''}</span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>

        {/* TAGS */}
        <div style={{ background: '#fff', border: '1px solid #ebebeb', borderRadius: 14, padding: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111', marginBottom: 16 }}>Tags / Keywords</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: 6, padding: '8px 12px', border: '1px solid #e0e0e0', borderRadius: 9, background: '#fff', minHeight: 42 }}>
              {(form.tags || []).map((tag: string, i: number) => (
                <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#f0f0f0', borderRadius: 20, padding: '3px 10px', fontSize: 12, color: '#333' }}>
                  {tag}<button onClick={() => setForm((f: any) => ({ ...f, tags: f.tags.filter((_: any, j: number) => j !== i) }))} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: '#999', padding: 0, lineHeight: 1 }}>×</button>
                </span>
              ))}
              {(form.tags || []).length < 5 && (
                <input placeholder="+ tag" onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { const v = (e.target as HTMLInputElement).value.trim(); if (v) { setForm((f: any) => ({ ...f, tags: [...(f.tags || []), v].slice(0, 5) })); (e.target as HTMLInputElement).value = ''; } e.preventDefault(); } }} style={{ border: 'none', outline: 'none', fontSize: 12, background: 'transparent', minWidth: 80 }} />
              )}
            </div>
            <AIBtn field="tags" />
          </div>
          <p style={{ fontSize: 11, color: '#aaa' }}>Máximo 5 tags. Presiona Enter o coma para agregar.</p>
        </div>

        <button onClick={save} disabled={saving} style={{ padding: '14px 0', background: saved ? '#15803d' : saving ? '#999' : '#CC0000', border: 'none', borderRadius: 12, color: 'white', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', transition: 'background .2s' }}>
          {saved ? '✓ Guardado correctamente' : saving ? 'Guardando...' : 'Guardar producto'}
        </button>

        {/* ── Facebook Auto-Post ── */}
        <div style={{ background: '#f0f7ff', border: '1px solid #bfdbfe', borderRadius: 12, padding: 18, marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#1877f2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#1e3a5f' }}>Publicar en Facebook</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>Publica este producto en tu Fan Page y grupos</div>
            </div>
          </div>

          {/* Target checkboxes */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
            {[
              { key: 'page', label: '📄 Fan Page', sub: 'LaTiendaDeComicsCo' },
              { key: 'group_comics', label: '👥 Comics Colombia', sub: 'Grupo' },
              { key: 'group_subastas', label: '🏷️ Subastas Comics', sub: 'Grupo' },
            ].map(t => (
              <label key={t.key} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', padding: '6px 12px', background: fbTargets[t.key as keyof typeof fbTargets] ? '#dbeafe' : 'white', borderRadius: 8, border: `1px solid ${fbTargets[t.key as keyof typeof fbTargets] ? '#93c5fd' : '#e0e0e0'}`, fontSize: 12, fontWeight: 600, color: '#1e3a5f' }}>
                <input type="checkbox" checked={fbTargets[t.key as keyof typeof fbTargets]}
                  onChange={e => setFbTargets(prev => ({ ...prev, [t.key]: e.target.checked }))}
                  style={{ accentColor: '#1877f2' }} />
                {t.label}
              </label>
            ))}
          </div>

          {/* Post preview */}
          <div style={{ background: 'white', borderRadius: 8, padding: '10px 14px', marginBottom: 12, border: '1px solid #e2e8f0', fontSize: 12, color: '#374151', lineHeight: 1.6 }}>
            <b>Vista previa del post:</b><br />
            🎉 {form.title || 'Título del producto'}<br />
            💥 Precio: ${Math.round(parseFloat(form.price_usd || '0') * exchangeRate).toLocaleString('es-CO')} COP<br />
            🛒 Ver producto en latiendadecomics.com
          </div>

          <button
            onClick={async () => {
              if (!Object.values(fbTargets).some(v => v)) { setFbResult({ error: 'Selecciona al menos un destino' }); return; }
              setFbPosting(true); setFbResult(null);
              const targets = Object.entries(fbTargets).filter(([, v]) => v).map(([k]) => k);
              const res = await fetch('/api/admin/facebook-post', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  title: form.title, description: form.description, slug: form.slug,
                  price_cop: parseFloat(form.price_usd || '0') * exchangeRate,
                  imageUrl: images[0]?.url || '',
                  targets,
                }),
              });
              const d = await res.json();
              setFbResult(d);
              setFbPosting(false);
            }}
            disabled={fbPosting || !form.title}
            style={{ width: '100%', padding: '11px 0', background: fbPosting ? '#93c5fd' : '#1877f2', color: 'white', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: fbPosting ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}>
            {fbPosting ? '⏳ Publicando...' : '📢 Publicar en Facebook'}
          </button>

          {fbResult && (
            <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 8, background: fbResult.success ? '#f0fdf4' : '#fef2f2', border: `1px solid ${fbResult.success ? '#86efac' : '#fca5a5'}`, fontSize: 12 }}>
              {fbResult.success ? (
                <div>
                  <b style={{ color: '#15803d' }}>✅ Publicado exitosamente</b>
                  {fbResult.results && Object.entries(fbResult.results).map(([k, v]: [string, any]) => (
                    <div key={k} style={{ marginTop: 4, color: v.id ? '#16a34a' : '#dc2626' }}>
                      {k === 'page' ? '📄 Fan Page' : k === 'group_comics' ? '👥 Comics Colombia' : '🏷️ Subastas'}: {v.id ? `✓ post_id: ${v.id}` : `✗ ${v.error?.message || v.error}`}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ color: '#dc2626' }}>
                  <b>❌ Error:</b> {fbResult.error || 'No se pudo publicar. Verifica el token en las variables de entorno.'}
                  {fbResult.results && <div style={{ marginTop: 6, fontSize: 11, color: '#9ca3af' }}>Detalle: {JSON.stringify(fbResult.results)}</div>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
