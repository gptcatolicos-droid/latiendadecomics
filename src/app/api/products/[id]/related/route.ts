import {candidates,recommend} from '@/modules/catalog/recommend';
import {consumeRateLimit,requestClientKey} from '@/infrastructure/rate-limit/memory';

export async function GET(req:Request,{params}:{params:{id:string}}){
 if(!consumeRateLimit('related:'+requestClientKey(req.headers),45,60000).allowed)return new Response(null,{status:429});
 const rows=await candidates(params.id);
 const {books,source}=await recommend(params.id,rows);
 return Response.json(books,{headers:{'Cache-Control':'no-store','X-Jarvis-Source':source}});
}
