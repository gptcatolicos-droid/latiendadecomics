import {CHARACTERS} from '@/lib/characters-data';

const heroes=CHARACTERS.filter(c=>['dc','marvel'].includes(c.universe));
const compact=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases:Record<string,string>={
  hombrearana:'Spider-Man',mujermaravilla:'Wonder Woman',
  linternaverde:'Green Lantern',capitanamerica:'Captain America',lobezno:'Wolverine',
  vengadores:'Avengers',ligadelajusticia:'Justice League',guason:'Joker',
  doctorextrano:'Doctor Strange',panteranegra:'Black Panther',
  flash:'Flash',punisher:'Punisher',spidey:'Spider-Man',
};
for(const c of heroes)if(c.realName.includes(' ')&&!/desconocido|varios|unknown/i.test(c.realName)){
  aliases[compact(c.realName)]=c.name;
}

// One insertion, deletion, substitution or adjacent transposition.
function oneEdit(a:string,b:string){
 if(Math.abs(a.length-b.length)>1)return false;
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):b.slice(i+1)===a.slice(i);
 const swap=a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
 return swap||(a.length>=5&&a.slice(i+1)===b.slice(i+1));
}
export function characterIndex(tags:string[]){
 const names=new Map<string,string>();
 for(const n of [...tags,...heroes.map(c=>c.name),'Avengers','Miles Morales','Supergirl','Batgirl','Justice League','X-Men']){
   names.set(compact(n),n);
 }
 for(const [alias,name] of Object.entries(aliases))names.set(alias,name);
 function matches(text:string){
   const key=compact(text);
   const exact=names.get(key);
   if(exact)return [exact];
   if(key.length<4||key.length>50||/\d/.test(key))return [];
   const results=new Set<string>();
   for(const [candidate,name] of names){
     if(candidate.length>=4&&oneEdit(key,candidate))results.add(name);
   }
   return [...results];
 }
 function correctNames(text:string){
   return text.replace(/\bhombre[ -]+ara[nñ]a\b/gi,'Spider-Man')
     .replace(/\b(?:spider[ -]m[a-z]{2,4}|[a-z]{5,20})\b/gi,word=>{
       const options=matches(word);
       return options.length===1?options[0]:word;
     });
 }
 return {matches,correctNames,exact:(text:string)=>names.get(compact(text))};
}
