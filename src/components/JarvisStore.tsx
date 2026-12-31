"use client";
import RecentBooks,{useRememberBook} from './RecentBooks';
import {commerce} from './Medicion';
import StoreFooter from '@/components/StoreFooter';
import { useState, useRef, useEffect } from "react";
import ProductPageClient, {EditionConversation} from './product/ProductPageClient';
import type { Product } from '@/types';
import Link from "next/link";
import {ProductLabels,delivery} from './ProductLabels';
import type { Book } from "@/modules/catalog/store";
import { usePreviewBag } from "./usePreviewBag";
import {useCart} from "@/hooks/useCart";
import "./shop.css";

const greetings = [
  ["¿Qué quieres", "leer hoy?"],
  ["¿Qué cómic", "estás buscando?"],
  ["¿Qué superhéroe", "te gusta?"],
  ["¿Qué edición", "buscas hoy?"],
];
import GallerySuggestion from '@/components/GallerySuggestion';
import type {GalleryLink} from '@/lib/gallery-match';
type Message = { role: "assistant" | "user"; content:string; gallery?:GalleryLink};
function Cover({ src, title }: { src?: string; title: string }) {
  const [broken, setBroken] = useState(false);
  return src && !broken ? (
    <img
      className="j-cover"
      src={src}
      alt={title}
      onError={() => setBroken(true)}
    />
  ) : null;
}
export default function ShopPage({ initial,live=false }: { initial: Book[];live?:boolean }) {
  const [g, setG] = useState(0);
  const usd=false;
  const [bag, setBag] = useState(false);
  const [focusLine,setFocusLine]=useState('');
  const [cartBook,setCartBook]=useState<Product|null>(null);
  const [failedBook,setFailedBook]=useState('');
  const listY=useRef(0);
  const cartY=useRef(0);
  function mobile(){return window.matchMedia('(max-width: 800px)').matches}
  function showCart(open:boolean){
    if(open)cartY.current=window.scrollY;
    setBag(open);
    if(mobile())requestAnimationFrame(()=>window.scrollTo(0,open?0:cartY.current));
  }
  const [detail,setDetail]=useState<Product|null>(null);
  const [opening,setOpening]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    const change=()=>{
      const slug=location.hash.startsWith('#edicion-')?location.hash.slice(9):'';
      setOpening(slug);setDetail(null);setBag(false);setError('');
      if(slug)window.scrollTo(0,0);
      else if(mobile()&&listY.current)requestAnimationFrame(()=>window.scrollTo(0,listY.current));
    };
    change();
    window.addEventListener('hashchange',change);
    return ()=>window.removeEventListener('hashchange',change);
  },[]);
  const [books, setBooks] = useState(initial);
  const selected=books.find(b=>b.slug===opening);
  useEffect(()=>{
    if(!opening)return;
    if(!selected){setError('Vuelve a buscar esta edición en el catálogo.');return}
    const controller=new AbortController();
    fetch('/api/products/'+encodeURIComponent(selected.id),{signal:controller.signal,cache:'no-store'})
      .then(r=>r.json()).then(({data})=>{
        if(!data||data.status!=='published'||data.migration_choice==='skip')throw Error();
        if(!controller.signal.aborted)setDetail(data);
      }).catch(()=>{if(!controller.signal.aborted)setError('No se pudo abrir esta edición.')});
    return ()=>controller.abort();
  },[opening,selected]);
  useEffect(()=>{
    if(live&&detail)commerce('view_item',[detail]);
  },[live,detail]);
  function back(){
    window.history.replaceState(window.history.state,'',location.pathname+location.search);
    if(mobile())requestAnimationFrame(()=>window.scrollTo(0,listY.current));
    setOpening('');setDetail(null);setBag(false);setError('');
  }
  const [term, setTerm] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const real=useCart();
  const preview=usePreviewBag();
  const {items,totalItems,addItem,updateQty}=live?real:preview;
  const current=bag?(items.find(i=>(i.line_id||i.id)===focusLine)||items[items.length-1]):undefined;
  const bookId=current?.id;
  useRememberBook(live?bookId:undefined);
  const chosen=detail?.id===bookId?detail:cartBook?.id===bookId?cartBook:null;
  useEffect(()=>{
    if(!bookId||detail?.id===bookId)return;
    const controller=new AbortController();
    setFailedBook('');
    fetch('/api/products/'+encodeURIComponent(bookId),{signal:controller.signal,cache:'no-store'})
      .then(r=>r.json()).then(({data})=>{
        if(data?.status!=='published'||data.id!==bookId)throw Error();
        if(!controller.signal.aborted)setCartBook(data);
      }).catch(()=>{if(!controller.signal.aborted)setFailedBook(bookId)});
    return ()=>controller.abort();
  },[bookId,detail]);
  function selectCartBook(line:string){
    setFocusLine(line);
    if(mobile())requestAnimationFrame(()=>document.getElementById('cart-jarvis')?.scrollIntoView({block:'start'}));
  }
  function edition(slug:string){
    return {href:live?'/producto/'+slug:'#edicion-'+slug,onClick:(e:React.MouseEvent)=>{
      listY.current=window.scrollY;
      if(!live||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.button!==0)return;
      e.preventDefault();
      location.hash='edicion-'+slug;
    }};
  }
  useEffect(() => {
    try {
      const next =
        (Number(localStorage.getItem("j-greeting") ?? -1) + 1) %
        greetings.length;
      setG(next);
      localStorage.setItem("j-greeting", String(next));
    } catch {}
  }, []);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [messages, busy]);
  useEffect(() => {
    results.current?.scrollTo(0, 0);
  }, [books, bag]);
  const price = (item: { price_usd: number; price_cop: number }, qty = 1) =>
    usd
      ? "US$ " + (Number(item.price_usd) * qty).toFixed(2)
      : "$" + (Number(item.price_cop) * qty).toLocaleString("es-CO");
  async function send(text: string) {
    if (!text.trim() || busy) return;
    const conversation: Message[] = [
      ...messages,
      { role: "user", content: text.trim() },
    ];
    setMessages(conversation);
    setBusy(true);
    try {
      const r = await fetch(live?"/api/tienda/chat":"/api/jarvis/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: conversation.slice(-12),
          term,
          shown: books.map((b) => b.id),
          currency: usd ? "USD" : "COP",
        }),
      });
      const data = await r.json();
      if (!r.ok) throw Error();
      setMessages([...conversation, { role: "assistant", content: data.text, gallery:data.gallery }]);
      if(data.clarify)return;
      setTerm(data.term);
      setBooks(data.products);
      if(live)commerce('view_item_list',data.products,{item_list_name:'Resultados de Jarvis'});
    } catch {
      setMessages([
        ...conversation,
        {
          role: "assistant",
          content:
            "No pude consultar el catálogo. Intenta de nuevo en un momento.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <><div className="jarvis">
      <header>
        {live&&<span hidden data-shop-event={JSON.stringify({event:'view_item_list',products:initial.map(({id,title,price_usd})=>({id,title,price_usd})),extra:{item_list_name:'Novedades'}})}/>}
        <a href={live?'/':'/jarvis'} className="edition-home" aria-label="Volver al inicio"><img width="165" src="/logo.webp" alt="La Tienda de Comics" /></a>
        <div>
          <a href="/blog" className="gallery-nav">Galerías</a><Link href="/mis-pedidos">Mis pedidos</Link>
          {live?<Link href='/catalogo'>Catálogo</Link>:<Link href='/admin'>Admin</Link>}
          <button className="j-dark" onClick={() => {
            if(!bag&&detail)setFocusLine(items.find(i=>i.id===detail.id)?.line_id||detail.id);
            showCart(!bag);
          }}>
            Carrito ({totalItems})
          </button>
        </div>
      </header>
      {opening&&!bag&&(detail&&selected?<ProductPageClient key={detail.id} product={detail} onBack={live?back:undefined} preview={live?undefined:{usd,back,add:qty=>{
        addItem({...selected,price_cop:detail.price_cop,price_usd:detail.price_usd,image_url:detail.images?.[0]?.url||selected.image},qty);
        setFocusLine(detail.id);showCart(true);
      }}}/>:<div role="status"><p>{error||'Abriendo edición…'}</p><button onClick={back}>← Volver a resultados</button></div>)}
      <main className={bag?"j-cart-open":undefined} style={opening&&!bag?{display:'none'}:undefined}>
        {bag?<aside id="cart-jarvis">
          <strong><i>J</i> Jarvis</strong>
          {current?<><h2>{current.title}{current.variant_title?' · '+current.variant_title:''}</h2>
            {chosen?<EditionConversation key={current.line_id||current.id} product={chosen} variant={current.variant_id}/>:
              <p role="status">{failedBook===current.id?'No pudimos cargar la ficha de esta edición.':'Consultando esta edición…'}</p>}
          </>:<p>Vuelve a los productos para elegir una edición.</p>}
        </aside>:<aside>
          <div className="j-row">
            <strong>
              <i>J</i> Jarvis
            </strong>
            {messages.length > 0 && (
              <button
                disabled={busy}
                onClick={() => {
                  back();setMessages([]);
                  setTerm("");
                  setBooks(initial);
                  setBag(false);
                  setG((g + 1) % greetings.length);
                }}
              >
                Nueva charla
              </button>
            )}
          </div>
          {!messages.length && (
            <h1>
              {live&&<span className="j-brand">Tienda de cómics en Colombia </span>}
              {greetings[g][0]} <em>{greetings[g][1]}</em>
            </h1>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const field = e.currentTarget.elements.namedItem(
                "message",
              ) as HTMLInputElement;
              if (!busy) {
                listY.current=0;
                if(mobile()){field.blur();window.scrollTo(0,0)}
                void send(field.value);
                field.value = "";
              }
            }}
          >
            <input
              aria-label="Escribe a Jarvis"
              name="message" enterKeyHint="send"
              autoComplete="off"
              maxLength={450}
              placeholder="Pregúntame por un cómic…"
            />
            <button disabled={busy} aria-label="Enviar">
              ↑
            </button>
          </form>
          <div ref={feed} role="log" className="j-feed">
            {live&&!opening&&!messages.length&&<RecentBooks/>}
            {messages.map((m, i) => (
              <p key={i}>
                <b>{m.role === "assistant" ? "Jarvis" : "Tú"}</b>
                {m.content}<GallerySuggestion gallery={m.gallery}/>
              </p>
            ))}
            {busy && <p>Consultando el catálogo…</p>}
          </div>
        </aside>}
        <article>
          <div className="j-row">
            <h2>
              {bag
                ? "Tu carrito"
                : messages.length
                  ? "Tu selección"
                  : "Recién llegados"}
            </h2>
            {bag && <button onClick={() => showCart(false)}>{opening?"← Edición":"← Productos"}</button>}
          </div>
          <div ref={results} className={"j-results " + (bag ? "" : "j-books")}>
            {bag
              ? items.map((b) => (
                  <section key={b.line_id || b.id}>
                    <Cover src={b.image_url} title={b.title} />
                    <div>
                      <h3><button className="cart-title" aria-pressed={current===b} onClick={()=>selectCartBook(b.line_id||b.id)}>{b.title}{b.variant_title?' · '+b.variant_title:''}</button></h3>
                      <strong>{price(b, b.quantity)}</strong>
                      <div className="j-row">
                        <button
                          aria-label="Restar"
                          onClick={() =>
                            updateQty(b.line_id || b.id, b.quantity - 1)
                          }
                        >
                          −
                        </button>
                        {b.quantity}
                        <button
                          aria-label="Sumar"
                          disabled={b.quantity >= 25}
                          onClick={() =>
                            updateQty(b.line_id || b.id, b.quantity + 1)
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </section>
                ))
              : books.map((b) => (
                  <section key={b.id}>
                    {b.image&&<a className="j-cover-link" {...edition(b.slug)} aria-label={'Ver '+b.title}><Cover src={b.image} title={b.title}/></a>}
                    <div>
                      <b>{b.publisher}</b>
                      <h3>
                        <a {...edition(b.slug)}>{b.title}</a>
                      </h3>
                      <ProductLabels item={b}/><small>{b.delivery_type==='immediate' && !b.preventa_enabled && 'Envío estimado en '}{delivery(b)}</small>
                      <div className="j-row">
                        <strong>{price(b)} COP{b.show_usd!==false&&<small style={{display:'block',color:'#666',fontWeight:400}}>≈ US$ {Number(b.price_usd).toFixed(2)}</small>}</strong>
                        <button
                          className="j-add"
                          onClick={() => {
                            addItem({ ...b, image_url: b.image });
                            setFocusLine(b.id);showCart(true);
                          }}
                        >
                          Agregar al carrito
                        </button>
                      </div>
                    </div>
                  </section>
                ))}
            {bag && !items.length && <p>Tu carrito está vacío.</p>}
            {!bag && !books.length && (
              <p>
                {messages.length
                  ? "No hay coincidencias."
                  : "Estamos preparando el catálogo. Puedes preguntar por una edición."}
              </p>
            )}
          </div>
          {bag && items.length > 0 && (
            <footer>
              <div className="j-row">
                Subtotal{" "}
                <strong>
                  {price({
                    price_cop: items.reduce(
                      (a, b) => a + b.quantity * b.price_cop,
                      0,
                    ),
                    price_usd: items.reduce(
                      (a, b) => a + b.quantity * b.price_usd,
                      0,
                    ),
                  })}
                </strong>
              </div>
              <Link href={live?'/checkout':'/jarvis/checkout'}>Comprar</Link>
            </footer>
          )}
        </article>
      </main>
    </div><StoreFooter/></>
  );
}
