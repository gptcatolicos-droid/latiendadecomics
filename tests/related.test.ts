import {expect,it} from 'vitest';
import {selectBooks} from '../src/modules/catalog/recommend';
it('keeps real prices, discards invalid suggestions and caps the rail at 10',()=>{
 const rows=Array.from({length:14},(_,i)=>({id:String(i),title:'Title '+i,slug:'book-'+i,price_cop:1000+i,image:'img',source:'seed',updated:'now'}));
 const items=selectBooks(rows,[8,8,-1,'5',5,100]);
 expect(items).toHaveLength(10);
 expect(items[0].price_cop).toBe(1008);
 expect(items[1].id).toBe('5');
 expect(new Set(items.map(b=>b.id)).size).toBe(10);
 expect(selectBooks(rows.slice(0,2),[])).toHaveLength(2);
});
