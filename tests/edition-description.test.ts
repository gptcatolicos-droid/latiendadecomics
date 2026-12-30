import {it,expect} from 'vitest';
import {editionDescription} from '../src/lib/editionDescription';
it('distinguishes a synopsis from copied catalog titles',()=>{
 const title='Batman Black and White Box Set';
 expect(editionDescription(title,'<p>Batman: Black and White Box Set.</p>')).toBe('');
 expect(editionDescription(title,null)).toBe('');
 expect(editionDescription(title,title+' reúne historias.')).toBe(title+' reúne historias.');
});
