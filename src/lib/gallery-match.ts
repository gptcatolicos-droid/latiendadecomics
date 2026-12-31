import { CHARACTERS } from './characters-data'

export type GalleryLink = {slug:string; title:string}

export function words(value:string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,' ').trim()
    .replace(/\b(?:spider man|hombre arana)\b/g,'spiderman')
}

export function matchGallery(input:string, list:GalleryLink[]):GalleryLink|undefined {
  const text = words(input)
  if (!text) return
  const includes = (s:string) => s.length >= 3 && (' '+text+' ').includes(' '+s+' ')
  const hero = CHARACTERS.find(c=>includes(words(c.name)) || includes(words(c.slug)))
  let best:GalleryLink|undefined
  let score = 0
  for (const {slug,title} of list) {
    const rank = hero?.relatedGalleries.indexOf(slug) ?? -1
    const value = Math.max(rank>=0 ? 50-rank : 0, ...[words(slug),words(title)].map(key =>
      key===text ? 1000 : includes(key) ? 100+key.length :
      text.length>=4 && (' '+key+' ').includes(' '+text+' ') ? 10 : 0))
    if (value>score) {score=value;best={slug,title}}
  }
  return best
}
