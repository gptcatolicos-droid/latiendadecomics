import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
import {answer} from '@/modules/catalog/answer';

const {catalog,create}=vi.hoisted(()=>({catalog:vi.fn(),create:vi.fn()}));
vi.mock('@/lib/db',()=>({ensureInit:async()=>{},query:async()=>({rows:[{slug:'amazing-spider-man',title:'Amazing Spider-Man'}]})}));
vi.mock('@/modules/catalog/store',()=>({catalog,catalogCharacters:async()=>[]}));
vi.mock('openai',()=>({default:class{chat={completions:{create}}}}));
const book={id:'1',title:'Spider-Man Noir',universe:'Marvel',price_cop:145000,price_usd:35};
const ask=async(content:string,term='')=>(await answer(new NextRequest('https://example.com/api/tienda/chat',{
 method:'POST',headers:{'x-forwarded-for':'test-'+encodeURIComponent(content)},body:JSON.stringify({messages:[{role:'user',content}],term}),
}))).json();
beforeEach(()=>{
 vi.stubEnv('OPENAI_API_KEY','test');
 catalog.mockResolvedValue([book]);
 create.mockImplementation(async opts=>({model:opts.model,choices:[{message:{content:opts.response_format?'{"query":"Spider-Man","universe":"Marvel"}':'NO_DISPONIBLE'}}]}));
});
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks()});
it('keeps available books even if the writer rejects the corrected name',async()=>{
 const r=await ask('spidermna');
 expect(r.products).toEqual([book]);
 expect(r.gallery?.slug).toBe('amazing-spider-man');
 expect(r.text).toContain('Spider-Man');
 expect(catalog).toHaveBeenCalledWith('Spider-Man',30,'Marvel');
 expect(create.mock.calls.at(-1)?.[0].messages.at(-1).content).toBe('Spider-Man');
});
it('keeps the edition and issue number with AI offline',async()=>{
 vi.stubEnv('OPENAI_API_KEY','');
 catalog.mockResolvedValue([]);
 const r=await ask('busco spidermna Noir 98765');
 expect(catalog).toHaveBeenCalledWith('Spider-Man Noir 98765',30,'Marvel');
 expect(r.hasProducts).toBe(false);
});
it('resolves unambiguous character typos without the model',async()=>{
 vi.stubEnv('OPENAI_API_KEY','');
 for(const q of ['spiderman','spider man','spider-mna','Spidreman','hombre araña','spidermann']){
   expect((await ask(q)).term).toBe('Spider-Man');
 }
 expect((await ask('batmna')).term).toBe('Batman');
 expect((await ask('supermna')).term).toBe('Superman');
});
it('keeps the requested issue when the parser broadens a search',async()=>{
 catalog.mockResolvedValue([]);
 const r=await ask('spidermna Noir #98765');
 expect(r.term).toBe('Spider-Man Noir #98765');
 expect(r.hasProducts).toBe(false);
});
it('introduces the character and shows the catalog for a conversational request',async()=>{
 const r=await ask('¿Tienes algo de spidermna?');
 expect(r.text).toMatch(/^Parece que buscas algo de Spider-Man\. Te muestro lo que tenemos\./);
 expect(r.products).toEqual([book]);
 expect(r.gallery?.slug).toBe('amazing-spider-man');
});
it('does not promise results for an unavailable character',async()=>{
 catalog.mockResolvedValue([]);
 const r=await ask('wolvernie');
 expect(r.text).toContain('Wolverine');
 expect(r.text).not.toContain('Te muestro');
});
