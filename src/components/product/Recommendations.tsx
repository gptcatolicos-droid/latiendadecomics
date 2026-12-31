'use client';
import {useEffect,useRef,useState} from 'react';
import type {Recommendation} from '@/modules/catalog/recommend';
import './recommendations.css';

export default function Recommendations({id,initial=[]}:{id:string;initial?:Recommendation[]}){
 const [books,setBooks]=useState(initial);
 const [edges,setEdges]=useState({start:true,end:true});
 const rail=useRef<HTMLDivElement>(null);
 const interacted=useRef(false);
 useEffect(()=>{
   const controller=new AbortController();
   fetch('/api/products/'+encodeURIComponent(id)+'/related',{signal:controller.signal})
     .then(r=>r.ok?r.json():null).then(rows=>{
       if(Array.isArray(rows)&&!controller.signal.aborted&&!interacted.current)setBooks(rows);
     }).catch(()=>{});
   return ()=>controller.abort();
 },[id]);
 useEffect(()=>{
   const el=rail.current;
   if(!el)return;
   function update(){
     if(!el)return;
     setEdges({start:el.scrollLeft<=1,end:el.scrollLeft+el.clientWidth>=el.scrollWidth-1});
   }
   update();
   const observer=new ResizeObserver(update);
   observer.observe(el);
   el.addEventListener('scroll',update);
   return ()=>{observer.disconnect();el.removeEventListener('scroll',update)};
 },[books]);
 function move(dir:number){
   const el=rail.current;
   if(!el)return;
   interacted.current=true;
   const distance=el.children[1] instanceof HTMLElement?el.children[1].offsetLeft-(el.children[0] as HTMLElement).offsetLeft:el.clientWidth;
   el.scrollBy({left:dir*distance,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 if(!books.length)return null;
 return <div className="recommendations" role="region" aria-label="Jarvis te recomienda" aria-roledescription="carrusel"
   onPointerDown={()=>{interacted.current=true}} onFocus={()=>{interacted.current=true}} onWheel={()=>{interacted.current=true}}>
   <div className="rec-heading">
     <h3>Jarvis te recomienda</h3>
     {!(edges.start&&edges.end)&&<div>
       <button aria-label="Recomendación anterior" disabled={edges.start} onClick={()=>move(-1)}>←</button>
       <button aria-label="Siguiente recomendación" disabled={edges.end} onClick={()=>move(1)}>→</button>
     </div>}
   </div>
   <div className="rec-track" ref={rail}>
    {books.map(book=><a key={book.id} href={'/producto/'+book.slug} title={book.title}>
      <img src={book.image} alt="" loading="lazy"/>
      <span>{book.title}</span>
      <strong>${Number(book.price_cop).toLocaleString('es-CO')} COP</strong>
    </a>)}
   </div>
 </div>
}
