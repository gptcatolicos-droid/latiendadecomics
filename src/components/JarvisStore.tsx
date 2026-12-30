"use client";
import { useState, useRef, useEffect } from "react";
import ProductPageClient from './product/ProductPageClient';
import type { Product } from '@/types';
import Link from "next/link";
import {ProductLabels,delivery} from './ProductLabels';
import type { Book } from "@/modules/catalog/store";
import { usePreviewBag as useCart } from "./usePreviewBag";
import "./shop.css";

const greetings = [
  ["¿Qué quieres", "leer hoy?"],
  ["¿Qué cómic", "estás buscando?"],
  ["¿Qué superhéroe", "te gusta?"],
  ["¿Qué edición", "buscas hoy?"],
];
type Message = { role: "assistant" | "user"; content: string };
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
export default function ShopPage({ initial }: { initial: Book[] }) {
  const [g, setG] = useState(0);
  const [usd, setUsd] = useState(false);
  const [bag, setBag] = useState(false);
  const [detail,setDetail]=useState<Product|null>(null);
  const [opening,setOpening]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    const change=()=>{setOpening(location.hash.startsWith('#edicion-')?location.hash.slice(9):'');setDetail(null);setBag(false);setError('')};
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
  function back(){
    window.history.replaceState(window.history.state,'',location.pathname+location.search);
    setOpening('');setDetail(null);setBag(false);setError('');
  }
  const [term, setTerm] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const feed = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const { items, totalItems, addItem, updateQty } = useCart();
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
      const r = await fetch("/api/jarvis/chat", {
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
      setMessages([...conversation, { role: "assistant", content: data.text }]);
      setTerm(data.term);
      setBooks(data.products);
      setBag(false);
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
    <div className="jarvis">
      <header>
        <img width="165" src="/logo.webp" alt="La Tienda de Comics" />
        <div>
          <Link href="/mis-pedidos">Mis pedidos</Link>
          <Link href="/admin">Admin</Link>
          <select
            aria-label="Moneda"
            value={usd ? "USD" : "COP"}
            onChange={(e) => setUsd(e.target.value === "USD")}
          >
            <option>COP</option>
            <option>USD</option>
          </select>
          <button className="j-dark" onClick={() => setBag(!bag)}>
            Bolsa ({totalItems})
          </button>
        </div>
      </header>
      {opening&&!bag&&(detail&&selected?<ProductPageClient key={detail.id} product={detail} preview={{usd,back,add:qty=>{
        addItem({...selected,price_cop:detail.price_cop,price_usd:detail.price_usd,image_url:detail.images?.[0]?.url||selected.image},qty);
        setBag(true);
      }}}/>:<div role="status"><p>{error||'Abriendo edición…'}</p><button onClick={back}>← Volver a resultados</button></div>)}
      <main style={opening&&!bag?{display:'none'}:undefined}>
        <aside>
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
                void send(field.value);
                field.value = "";
              }
            }}
          >
            <input
              aria-label="Escribe a Jarvis"
              name="message"
              autoComplete="off"
              maxLength={450}
              placeholder="Pregúntame por un cómic…"
            />
            <button disabled={busy} aria-label="Enviar">
              ↑
            </button>
          </form>
          <div ref={feed} role="log" className="j-feed">
            {messages.map((m, i) => (
              <p key={i}>
                <b>{m.role === "assistant" ? "Jarvis" : "Tú"}</b>
                {m.content}
              </p>
            ))}
            {busy && <p>Consultando el catálogo…</p>}
          </div>
        </aside>
        <article>
          <div className="j-row">
            <h2>
              {bag
                ? "Tu bolsa"
                : messages.length
                  ? "Tu selección"
                  : "En el catálogo"}
            </h2>
            {bag && <button onClick={() => setBag(false)}>{opening?"← Edición":"← Productos"}</button>}
          </div>
          <div ref={results} className={"j-results " + (bag ? "" : "j-books")}>
            {bag
              ? items.map((b) => (
                  <section key={b.line_id || b.id}>
                    <Cover src={b.image_url} title={b.title} />
                    <div>
                      <h3>{b.title}</h3>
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
                    {b.image&&<a className="j-cover-link" href={'#edicion-'+b.slug} aria-label={'Ver '+b.title}><Cover src={b.image} title={b.title}/></a>}
                    <div>
                      <b>{b.publisher}</b>
                      <h3>
                        <a href={'#edicion-'+b.slug}>{b.title}</a>
                      </h3>
                      <ProductLabels item={b}/><small>{delivery(b)}</small>
                      <div className="j-row">
                        <strong>{price(b)}</strong>
                        <button
                          className="j-add"
                          onClick={() => {
                            addItem({ ...b, image_url: b.image });
                            setBag(true);
                          }}
                        >
                          + Agregar
                        </button>
                      </div>
                    </div>
                  </section>
                ))}
            {bag && !items.length && <p>Tu bolsa está vacía.</p>}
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
              <Link href="/jarvis/checkout">Comprar</Link>
            </footer>
          )}
        </article>
      </main>
    </div>
  );
}
