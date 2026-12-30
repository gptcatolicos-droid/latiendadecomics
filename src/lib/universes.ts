export type Universe='DC'|'Marvel';
export const isUniverse=(v:unknown):v is Universe=>v==='DC'||v==='Marvel';
export const dc=String.raw`\b(dc|batman|superman|nightwing|batgirl|supergirl|gotham|joker|harley quinn|wonder woman|mujer maravilla|justice league|liga de la justicia|green lantern|linterna verde|flash|aquaman|damian wayne|bruce wayne|clark kent|dark knight|caballero oscuro|catwoman|suicide squad|titans|watchmen|constantine|doom patrol)\b`;
export const marvel=String.raw`\b(marvel|spider[ -]?man|hombre araña|peter parker|miles morales|x[ -]?men|wolverine|lobezno|avengers|vengadores|iron man|captain america|capitán américa|hulk|thor|daredevil|fantastic four|cuatro fantásticos|deadpool|venom|magneto|black panther|doctor strange|punisher|moon knight|guardians of the galaxy|thanos|gwen stacy|carnage)\b`;
export function detectUniverse(text:string):Universe|null{
  const a=new RegExp(dc,'iu').test(text), b=new RegExp(marvel,'iu').test(text);
  return a===b?null:a?'DC':'Marvel';
}
export const merchandise=/\b(action figures?|figurines?|figuras?|statues?|estatuas?|funko|toys?|juguetes?|plush|busts?|t-shirts?|backpack|iron studios|art scale|model kit|dolls?)\b/i;
export function supplierFromUrl(value:string){
  try{
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname==='/')return null;
    switch(u.hostname.replace(/^www\./,'')){
      case 'amazon.com':return 'amazon';
      case 'midtowncomics.com':return 'midtown';
      case 'cheapgraphicnovels.com':return 'cheapgraphicnovels';
    }
  }catch{}
  return null;
}
