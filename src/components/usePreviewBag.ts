'use client';
import {useState, useEffect} from 'react';
import type {Book} from '@/modules/catalog/store';
type Line = Book & {quantity:number;image_url:string;line_id?:string;variant_id?:string;variant_title?:string};
const key='jarvis_preview_items';
export function usePreviewBag(){
  const [items,setItems]=useState<Line[]>([]);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    try{const data=JSON.parse(sessionStorage.getItem(key)||'[]');if(Array.isArray(data))setItems(data)}catch{}
    setReady(true)
  },[]);
  useEffect(()=>{if(ready)try{sessionStorage.setItem(key,JSON.stringify(items))}catch{}},[items,ready]);
  return {items,ready,totalItems:items.reduce((n,i)=>n+i.quantity,0),
    addItem:(b:Book & {image_url:string},quantity=1)=>setItems(old=>old.some(i=>i.id===b.id)?old.map(i=>i.id===b.id?{...i,...b,quantity:Math.min(25,i.quantity+quantity)}:i):[...old,{...b,quantity}]),
    updateQty:(id:string,quantity:number)=>setItems(old=>old.map(i=>i.id===id?{...i,quantity:Math.min(quantity,50)}:i).filter(i=>i.quantity>0))
  };
}
