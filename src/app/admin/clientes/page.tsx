import { getAdminSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { redirect } from 'next/navigation';
import Link from 'next/link';

export default async function Customers({searchParams}:{searchParams:{q?:string,page?:string}}){
 if(!await getAdminSession())redirect('/admin/login');
 const q=String(searchParams.q||'').trim().slice(0,100);
 const page=Math.max(1,parseInt(searchParams.page||'1')||1);
 const {rows}=await query(`SELECT lower(customer_email) email, (array_agg(customer_name ORDER BY created_at DESC))[1] AS name,
   count(*)::int orders, count(*) FILTER (WHERE payment_status='approved') paid,
   coalesce(sum(total_usd) FILTER (WHERE payment_status='approved'),0) spent, max(created_at) recent
   FROM orders WHERE customer_email ILIKE $1 OR customer_name ILIKE $1
   GROUP BY lower(customer_email) ORDER BY recent DESC LIMIT 51 OFFSET $2`,['%'+q+'%',(page-1)*50]);
 return <div className="admin-page"><h1>Clientes</h1>
 <p>Historial por correo de compra. El total incluye solo pedidos con pago aprobado.</p>
 <form style={{display:'flex',gap:8,flexWrap:'wrap',margin:'20px 0'}}><input name="q" placeholder="Nombre o correo" defaultValue={q} style={{padding:12,borderRadius:10,border:'1px solid #ddd'}}/><button type="submit">Buscar</button><Link href="/admin/contactos">Contactos de marketing →</Link></form>
 <section className="admin-panel" style={{padding:18}}>
 {!rows.length&&<p>No hay clientes que coincidan.</p>}
 {rows.slice(0,50).map(r=><details key={r.email} style={{borderBottom:'1px solid #eee',padding:'15px 0'}}>
 <summary style={{cursor:'pointer',overflowWrap:'anywhere'}}><b>{r.name}</b> · {r.email} · {r.orders} pedidos · USD {Number(r.spent).toFixed(2)}</summary>
 <p>Último pedido · {new Date(r.recent).toLocaleDateString('es-CO')} · Pagados · {r.paid}</p>
 <Link href={'/admin/pedidos?cliente='+encodeURIComponent(r.email)}>Ver pedidos →</Link></details>)}</section>
 {page>1&&<Link href={'?q='+encodeURIComponent(q)+'&page='+(page-1)}>← Anterior </Link>}
 {rows.length>50&&<Link href={'?q='+encodeURIComponent(q)+'&page='+(page+1)}>Siguiente →</Link>}
 </div>
}
