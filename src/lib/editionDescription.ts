export function editionDescription(title:string,description?:string|null){
  const text=(description||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').trim();
  const normalized=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const content=normalized(text);
  return content && content!==normalized(title) && content!==normalized(title+' La Tienda de Comics') ? text : '';
}
