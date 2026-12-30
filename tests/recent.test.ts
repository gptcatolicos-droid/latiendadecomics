import {it,expect} from 'vitest';
import {historyList} from '../src/components/RecentBooks';
it('keeps six distinct books for up to 30 days',()=>{
 const now=Date.now();
 const views=Array.from({length:8},(_,i)=>({id:String(i),time:now-i}));
 expect(historyList(views,now,'2').map(x=>x.id)).toEqual(['2','0','1','3','4','5']);
 expect(historyList(views,now+30*86400000)).toEqual([]);
 expect(historyList([{},null,{id:'old',time:now+1}],now)).toEqual([]);
});
