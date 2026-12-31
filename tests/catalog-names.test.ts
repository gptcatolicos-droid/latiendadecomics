import {expect,it} from 'vitest';
import {characterIndex} from '@/modules/catalog/characters';

it('recognizes transpositions, aliases and new characters from product tags',()=>{
 const index=characterIndex(['Zatanna','Blue Beetle']);
 for(const [q,name] of [['zatanan','Zatanna'],['Blue Betele','Blue Beetle'],['thro','Thor'],['Tony Stark','Iron Man'],['wonder wmoan','Wonder Woman'],['Guasón','Joker']])
   expect(index.matches(q)).toEqual([name]);
 expect(index.matches('Batman 234')).toEqual([]);
 expect(index.matches('Spider-Man Noir')).toEqual([]);
});
it('does not silently choose between close matches',()=>{
 expect(characterIndex(['Starfox','Starboy']).matches('Starbox')).toEqual(['Starfox','Starboy']);
});
