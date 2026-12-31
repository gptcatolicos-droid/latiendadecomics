// Conservative correction for familiar character names. Never fuzzy-match issues or ISBNs.
const characters = ['Spider-Man','Batman','Superman','Supergirl','Batgirl','Nightwing',
 'Wolverine','Deadpool','Daredevil','Avengers','Iron Man','Wonder Woman','Catwoman',
 'Black Panther','Aquaman','Punisher','Harley Quinn','Miles Morales','Peter Parker'];
const compact=(name:string)=>name.toLowerCase().replace(/[ -]/g,'');
const names=new Map(characters.map(name=>[compact(name),name]));

function oneEdit(a:string,b:string){
 if(Math.abs(a.length-b.length)>1)return false;
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):b.slice(i+1)===a.slice(i);
 return a.slice(i+1)===b.slice(i+1) ||
   (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
export function correctNames(text:string){
 return text.replace(/\bhombre[ -]+ara[nñ]a\b/gi,'Spider-Man')
   .replace(/\b(?:spider[ -]m[a-z]{2,4}|[a-z]{5,14})\b/gi,word=>{
     const key=compact(word);
     if(names.has(key))return names.get(key)!;
     const matches=characters.filter(name=>oneEdit(key,compact(name)));
     return matches.length===1?matches[0]:word;
   });
}
export function characterOnly(text:string){
 return names.get(compact(text.replace(/^[¿¡ ]+|[?!. ]+$/g,'')));
}
