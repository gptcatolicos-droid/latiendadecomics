import {query} from '@/lib/db';
export async function GET(_:Request,{params}:{params:{id:string}}){
 const image=(await query("SELECT image_bytes,mime_type FROM media_assets WHERE id=$1 AND storage_provider='postgres'",[params.id])).rows[0];
 if(!image?.image_bytes)return new Response(null,{status:404});
 return new Response(image.image_bytes,{headers:{'Content-Type':image.mime_type,'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});
}
