import {z} from 'zod';
import {query} from '@/lib/db';
import {merchandise} from '@/lib/universes';
import {consumeRateLimit,requestClientKey} from '@/infrastructure/rate-limit/memory';

export async function POST(req:Request){
 if(!consumeRateLimit('recent:'+requestClientKey(req.headers),60,60000).allowed)return new Response(null,{status:429});
 const ids=z.array(z.string().min(1).max(120)).min(1).max(6).safeParse(await req.json().catch(()=>null));
 if(!ids.success)return new Response(null,{status:400});
 const {rows}=await query(`SELECT p.id,p.slug,p.title,
 (SELECT url FROM product_images WHERE product_id=p.id ORDER BY is_primary DESC,sort_order LIMIT 1) AS image
 FROM products p WHERE p.id::text=ANY($1::text[]) AND p.status='published' AND p.slug<>''
 AND p.migration_choice IS DISTINCT FROM 'skip' AND p.title !~* $2
 AND p.category IN ('comics','libros','novela_grafica','manga','book','books')
 ORDER BY array_position($1::text[],p.id::text)`,[ids.data,merchandise.source.replaceAll('\\b','\\y')]);
 return Response.json(rows,{headers:{'Cache-Control':'private, no-store'}});
}
