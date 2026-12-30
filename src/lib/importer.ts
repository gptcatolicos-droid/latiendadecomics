import * as cheerio from 'cheerio';
import type {ImportedProduct} from '@/types';
import {merchandise,supplierFromUrl} from './universes';
export const detectSupplier=supplierFromUrl;

export async function importFromUrl(input:string):Promise<ImportedProduct>{
  let url=input;
  const supplier=supplierFromUrl(input);
  if(!supplier)throw Error('Usa una URL HTTPS de Midtown Comics, Amazon.com o Cheap Graphic Novels.');
  for(let n=0;n<4;n++){
    if(supplierFromUrl(url)!==supplier)throw Error('La redirección sale del proveedor.');
    const r=await fetch(url,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000)});
    if([301,302,303,307,308].includes(r.status)&&r.headers.get('location')){
      url=new URL(r.headers.get('location')!,url).href;
      continue;
    }
    if(!r.ok||!r.body||!r.headers.get('content-type')?.includes('text/html'))throw Error('El proveedor no entregó una ficha accesible.');
    const reader=r.body.getReader();
    const chunks:Uint8Array[]=[];
    let size=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>7000000){await reader.cancel();throw Error('Ficha demasiado grande.')}
      chunks.push(value);
    }
    return parseSupplierPage(url,Buffer.concat(chunks).toString('utf8'));
  }
  throw Error('Demasiadas redirecciones.');
}

export function parseSupplierPage(url:string,html:string):ImportedProduct {
  const supplier=supplierFromUrl(url);
  if(!supplier)throw Error('Proveedor no aceptado');
  const $=cheerio.load(html);
  let ld:any={};
  $('script[type="application/ld+json"]').each((_,node)=>{
    try{
      const raw=JSON.parse($(node).text());
      const obj=[raw].flat().flatMap(i=>i['@graph']||i).find(i=>[i['@type']].flat().some(t=>t==='Book'||t==='Product'));
      if(obj && (!ld.name||obj.offers))ld=obj;
    }catch{}
  });
  const meta=(key:string)=>$('meta[property="'+key+'"],meta[name="'+key+'"]').first().attr('content')||'';
  const text=(selector:string)=>$(selector).first().text().trim().replace(/\s+/g,' ');
  const title=String(ld.name||text('#productTitle,h1.product-title,h1.productTitle,h1[itemprop=name],.product-details h1,.product-title')||meta('og:title')||text('h1')).trim();
  if(!title||/captcha|robot check|access denied|just a moment|sign in|page not found/i.test(title))throw Error('No se encontró el producto. Comprueba el enlace o carga la ficha manualmente.');
  if(merchandise.test(title))throw Error('Se admiten solamente libros y cómics.');
  const offer=[ld.offers].flat()[0]||{};
  const rawPrice=offer.price||meta('product:price:amount')||$('[itemprop=price]').attr('content')||text('#corePrice_feature_div .a-offscreen,#price,.product-price,.price-box .price,.pricetag,.product-details .price,.product-details-market-price,.product-info .price,.price-current,.product-details-price,.product-prices .price,.a-price .a-offscreen');
  const price=Number(String(rawPrice).replace(/,/g,'').match(/\d+(?:\.\d+)?/)?.[0]||0);
  const currency=offer.priceCurrency||meta('product:price:currency')||'USD';
  const cover=$('#imgBlkFront,#landingImage,#ebooksImgBlkFront,[itemprop=image],.product-photo img,.product-image img,.product-details img').first();
  const images:string[]=[];
  for(const item of [ld.image,meta('og:image'),cover.attr('data-old-hires'),cover.attr('data-src'),cover.attr('src')].flat()){
    try{
      const source=typeof item==='string'?item:item?.url;
      if(!source)continue;
      const u=new URL(source,url);
      if(u.protocol==='https:'&&!images.includes(u.href))images.push(u.href);
    }catch{}
  }
  const availability=String(offer.availability||$('[itemprop=availability]').attr('href')||text('#availability,.availability,.stock-status,.product-availability,.product-details-availability'));
  const description=String(ld.description||text('#bookDescription_feature_div,.product-description,[itemprop=description]')||meta('og:description')||meta('description'));
  return {title,description:cheerio.load(description).text().trim().slice(0,6000),images:images.slice(0,4),supplier,supplier_url:url,
    price_original:currency==='USD'?price:0,price_original_currency:'USD',
    in_stock:/\bin\s*stock\b/i.test(availability)&&!/not|out of|unavailable/i.test(availability),
    publisher:ld.publisher?.name||ld.brand?.name||text('[itemprop=publisher]'),author:[ld.author].flat()[0]?.name||text('[itemprop=author]'),
    supplier_sku:String(ld.sku||ld.isbn||url.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i)?.[1]||''),
    category:/\b(novel|novela|book|libro)\b/i.test(title)&&!/graphic novel/i.test(title)?'libros':'comics'};
}
export function calculateSellingPrice(originalPrice: number, currency: 'USD'|'COP', marginPercent = 10, shippingUsd = 5, exchangeRateCOP = 4100): number {
  const baseUsd = currency === 'COP' ? originalPrice / exchangeRateCOP : originalPrice;
  return Math.round((baseUsd * (1 + marginPercent / 100) + shippingUsd) * 100) / 100;
}
