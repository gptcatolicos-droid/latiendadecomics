import {afterEach,expect,it,vi} from 'vitest';
import {quote,trackingStatus} from '@/lib/envia';
vi.mock('@/lib/db',()=>({query:async()=>({rows:[{id:'book',base:89000}]})}));
const data={items:[{product_id:'book',quantity:1,is_preventa:false}],customer:{name:'Prueba',phone:'0000000000',email:'test@example.com'},shipping_address:{country_code:'CO',country:'Colombia',line1:'Test',city:'Bogotá',state:'DC',postal_code:'110111'}};
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals()});
it('requires a verified packing profile and only quotes positive COP prices',async()=>{
 for(const k of ['API_KEY','ORIGIN_NAME','ORIGIN_PHONE','ORIGIN_STREET','CARRIERS','ENABLED'])vi.stubEnv('ENVIA_'+k,'true');
 const fetcher=vi.fn(async (_url:string,_opts:RequestInit)=>Response.json({data:[1,12000,9900,0].map((totalPrice,i)=>({currency:i?'COP':'USD',totalPrice,carrier:'test',service:'local'}))}));
 vi.stubGlobal('fetch',fetcher);
 vi.stubEnv('ENVIA_BOXES','{}');
 await expect(quote(data)).rejects.toThrow();
 expect(fetcher).not.toHaveBeenCalled();
 vi.stubEnv('ENVIA_BOXES','{"1":{"kg":1,"length":30,"width":22,"height":5}}');
 expect((await quote(data)).cop).toBe(9900);
 const req=JSON.parse(String(fetcher.mock.calls[0][1].body));
 expect(req.origin.postalCode).toBe('250002');
 expect(req.packages[0].declaredValue).toBe(89000);
 expect(req.destination.email).toBeUndefined();
});
it('only returns the matching tracking status',async()=>{
 vi.stubEnv('ENVIA_API_KEY','test');
 vi.stubGlobal('fetch',async()=>Response.json({data:[{trackingNumber:'123',status:'En ruta'}]}));
 expect(await trackingStatus('456')).toBeNull();
 expect(await trackingStatus('123')).toBe('En ruta');
});
