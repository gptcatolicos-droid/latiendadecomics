import {it,expect} from 'vitest';
import {detectUniverse,supplierFromUrl} from '../src/lib/universes';
import {parseSupplierPage} from '../src/lib/importer';

it('classifies series and identities and leaves crossovers undecided',()=>{
  expect(detectUniverse('Bruce Wayne')).toBe('DC');
  expect(detectUniverse('Miles Morales')).toBe('Marvel');
  expect(detectUniverse('Batman vs Spider-Man')).toBeNull();
  expect(detectUniverse('Una novela')).toBeNull();
});
it('allows only the three HTTPS stores',()=>{
  for(const url of ['http://amazon.com/dp/1','https://amazon.com.evil.test/dp/1','https://www.amazon.com@other.test/x','https://x.test/?x=midtowncomics.com','https://ironstudios.com/z'])expect(supplierFromUrl(url)).toBeNull();
});
it.each(['amazon.com','midtowncomics.com','cheapgraphicnovels.com'])('extracts structured book data at %s',host=>{
  const item=parseSupplierPage('https://www.'+host+'/book','<script type="application/ld+json">'+JSON.stringify({'@type':'Book',name:'Batman',image:'/cover.jpg',offers:{price:'23.99',availability:'https://schema.org/InStock'}})+'</script>');
  expect(item.images[0]).toBe('https://www.'+host+'/cover.jpg');
  expect(item.price_original).toBe(23.99);
  expect(item.in_stock).toBe(true);
});
it('rejects collectibles and never presumes availability',()=>{
  expect(()=>parseSupplierPage('https://www.amazon.com/dp/1','<h1>Batman action figure</h1>')).toThrow();
  expect(parseSupplierPage('https://www.amazon.com/dp/1','<h1>Batman</h1>').in_stock).toBe(false);
});
