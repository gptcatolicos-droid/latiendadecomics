'use client';
import {useEffect,useState} from 'react';

type View={id:string;time:number};
type Book={id:string;title:string;slug:string;image?:string};
const key='ltc_recent_v1';
const lifetime=30*86400000;
export function historyList(rows:unknown,now:number,id?:string){
 const list:View[]=id?[{id,time:now}]:[];
 if(Array.isArray(rows))for(const row of rows){
   if(list.length>=6)break;
   if(typeof row?.id==='string'&&row.id&&row.id.length<=120&&Number.isFinite(row.time)&&
     row.time<=now&&row.time>now-lifetime&&!list.some(b=>b.id===row.id))list.push({id:row.id,time:row.time});
 }
 return list;
}
function recent(id?:string){
 try{
   let rows:unknown=[];
   try{rows=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
   const list=historyList(rows,Date.now(),id);
   if(list.length)localStorage.setItem(key,JSON.stringify(list));
   else localStorage.removeItem(key);
   return list.map(b=>b.id);
 }catch{return []}
}
export function useRememberBook(id?:string){
 useEffect(()=>{if(id)recent(id)},[id]);
}
export default function RecentBooks(){
 const [books,setBooks]=useState<Book[]>([]);
 const [all,setAll]=useState(false);
 useEffect(()=>{
   const controller=new AbortController();
   const ids=recent();
   if(ids.length)fetch('/api/tienda/recientes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(ids),signal:controller.signal})
     .then(r=>r.ok?r.json():[]).then(rows=>{if(!controller.signal.aborted)setBooks(rows)}).catch(()=>{});
   return ()=>controller.abort();
 },[]);
 if(!books.length)return null;
 return <div className="j-recent">
  <div className="j-row"><h2>Vistos recientemente</h2>
   <button aria-label="Borrar historial de productos vistos" onClick={()=>{try{localStorage.removeItem(key)}catch{}setBooks([])}}>Borrar</button>
  </div>
  <div className="recent-grid">{books.slice(0,all?6:2).map(b=><a href={'/producto/'+b.slug} key={b.id}>
    {b.image&&<img src={b.image} alt="" width="44" height="64"/>}<span>{b.title}</span>
  </a>)}</div>
  {books.length>2&&<button aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Ver menos':'Ver todos ('+books.length+')'}</button>}
 </div>
}
