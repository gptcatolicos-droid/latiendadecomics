import { ensureInit, query } from './db'
import { matchGallery } from './gallery-match'

export const site = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.latiendadecomics.com').replace(/\/$/,'')
export type Gallery = {slug:string; title:string; first_image_url:string; total_issues:number}
export type Cover = {n:number; url:string; alt:string}

// Manual uploads can also exist only in custom_covers in older galleries.
const publicRows = `
  SELECT g.slug,g.title,g.description,g.seo_description,g.source_type,g.sort_order,
         c.n,c.url,c.alt,c.position
  FROM cb_galleries g
  CROSS JOIN LATERAL (
    SELECT issue_number n,image_url url,alt_text alt,coalesce(sort_order,issue_number) AS position FROM cb_covers WHERE gallery_slug=g.slug AND hidden IS NOT TRUE
    UNION ALL
    SELECT CASE WHEN v->>'issue_number' ~ '^[0-9]{1,8}$' THEN (v->>'issue_number')::int ELSE i::int END,
           v->>'url',v->>'title',i::int
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(g.custom_covers)='array' THEN g.custom_covers ELSE '[]'::jsonb END)
      WITH ORDINALITY AS a(v,i)
    WHERE NOT EXISTS (SELECT 1 FROM cb_covers WHERE gallery_slug=g.slug)
  ) c
  WHERE g.active AND g.slug ~ '^[a-z0-9-]+$' AND trim(g.title)<>'' AND c.url ~* '^(https?://[^/]|/[^/])'`

export async function galleries() {
  await ensureInit()
  return (await query<Gallery>(`
    SELECT slug,title,count(*)::int total_issues,(array_agg(url ORDER BY position,n))[1] first_image_url
    FROM (${publicRows}) published GROUP BY slug,title,sort_order ORDER BY sort_order,title,slug`)).rows
}

export async function gallery(slug:string) {
  await ensureInit()
  const {rows:[row]} = await query<{title:string;description:string;seo_description:string;source_type:string;covers:Cover[]}>(`
    SELECT title,description,seo_description,source_type,
           json_agg(json_build_object('n',n,'url',url,'alt',alt) ORDER BY position,n) covers
    FROM (${publicRows}) published WHERE slug=$1 GROUP BY title,description,seo_description,source_type`,[slug])
  return row
}

export async function suggestGallery(...terms:string[]) {
  try {
    const list=await galleries()
    for (const term of terms) {
      const result=matchGallery(term,list)
      if (result) return result
    }
  } catch { console.warn('Galerías no disponibles para Jarvis') }
}
