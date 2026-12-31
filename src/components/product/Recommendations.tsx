'use client';
import {useEffect,useRef,useState} from 'react';
import type {Recommendation} from '@/modules/catalog/recommend';
import './recommendations.css';

export default function Recommendations({id,initial=[]}:{id:string;initial?:Recommendation[]}){
 const [books,setBooks]=useState(initial);
 const [page,setPage]=useState(0);
 const interacted=useRef(false);
 useEffect(()=>{
   const controller=new AbortController();
   fetch('/api/products/'+encodeURIComponent(id)+'/related',{signal:controller.signal})
     .then(r=>r.ok?r.json():null).then(rows=>{
       if(Array.isArray(rows)&&!controller.signal.aborted&&!interacted.current)setBooks(rows);
     }).catch(()=>{});
   return ()=>controller.abort();
 },[id]);
 const pages=Math.ceil(books.length/2);
 const pair=books.slice(page*2,page*2+2);
 if(!books.length)return null;
 return <div className="recommendations" role="region" aria-label="Jarvis te recomienda" aria-roledescription="carrusel"
   onPointerDown={()=>{interacted.current=true}} onFocus={()=>{interacted.current=true}}>
   <div className="rec-heading">
     <h3>Jarvis te recomienda</h3>
     {pages>1&&<div>
       <button aria-label="Recomendación anterior" disabled={page===0} onClick={()=>setPage(page-1)}>←</button>
       <button aria-label="Siguiente recomendación" disabled={page===pages-1} onClick={()=>setPage(page+1)}>→</button>
     </div>}
   </div>
   <div className="rec-track" aria-live="polite" aria-atomic="true">
    {pair.map(book=><a key={book.id} href={'/producto/'+book.slug} title={book.title}>
      <img src={book.image} alt="" loading="lazy"/>
      <span>{book.title}</span>
      <strong>${Number(book.price_cop).toLocaleString('es-CO')} COP</strong>
    </a>)}
   </div>
 </div>
}
