import {getAdminSession} from '@/lib/auth';
import {query} from '@/lib/db';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {supplierFromUrl} from '@/lib/universes';

const suppliers={midtown:'Midtown Comics',amazon:'Amazon.com',cheapgraphicnovels:'Cheap Graphic Novels'};
export default async function Suppliers(){
 if(!await getAdminSession())redirect('/admin/login');
 const {rows}=await query(`SELECT supplier, count(*) FILTER(WHERE status='published') published,
    count(*) FILTER(WHERE status='draft') drafts FROM products GROUP BY supplier`);
 const queue=await query(`SELECT o.id,o.order_number,i.product_title,i.quantity,i.supplier_url FROM orders o
   JOIN order_items i ON i.order_id=o.id WHERE o.payment_status='approved'
   AND o.status NOT IN ('cancelled','refunded','shipped','delivered') AND i.supplier_url IS NOT NULL ORDER BY o.created_at`);
 const pending=queue.rows.filter(i=>supplierFromUrl(i.supplier_url));
 return <div className="admin-page"><h1>Dropshipping</h1>
 <p>Importa las URL en lote. Revisa el universo, la portada y el precio antes de publicar.</p>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(230px,100%),1fr))',gap:12,margin:'20px 0'}}>
 {Object.entries(suppliers).map(([id,label])=>{
 const info=rows.find(r=>r.supplier===id);
 return <section key={id} className="admin-panel" style={{padding:20}}><h3>{label}</h3>
 <p style={{margin:'14px 0'}}>{info?.published||0} publicados · {info?.drafts||0} borradores</p>
 <Link href={'/admin/productos?supplier='+id}>Ver productos →</Link></section>
 })}</div>
 <Link href="/admin/importar" style={{background:'#c91520',color:'white',padding:'12px 16px',borderRadius:10,display:'inline-block'}}>Importar productos</Link>
 <section className="admin-panel" style={{padding:20,marginTop:24}}>
 <h2>Pagos aprobados pendientes de despacho</h2>
 <p>Comprueba el stock y el costo en el proveedor antes de hacer la compra manual. Registra la guía en el pedido.</p>
 {!pending.length&&<p>Sin despachos pendientes para estos proveedores.</p>}
 {pending.map((i,n)=><div key={n} style={{padding:'16px 0',borderBottom:'1px solid #ddd'}}>
 <Link href={'/admin/pedidos/'+i.id}><b>{i.order_number}</b></Link> · {i.quantity} × {i.product_title} · <a href={i.supplier_url} target="_blank" rel="noreferrer">{suppliers[supplierFromUrl(i.supplier_url)!]} ↗</a>
 </div>)}</section></div>
}
