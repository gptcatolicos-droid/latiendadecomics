import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { gallery, site } from '@/lib/galleries'
import GalleryClient from './GalleryClient'

export const dynamic = 'force-dynamic'
type Props = {params:{slug:string}}

const details=cache(async (slug:string) => {
  const g=await gallery(slug)
  if (!g) notFound()
  const clean=(text?:string)=>text?.replace(/All Comics only Magazines only This series only/gi,'').trim()
  const count=g.covers.length
  const summary=`Explora ${count===1?'la portada':count+' portadas'} de ${g.title} en La Tienda de Comics. Abre cada imagen para ver los detalles de la ilustración y comparar ediciones.`
  return {...g, description:clean(g.description)||summary, seo:clean(g.seo_description)||summary, url:site+'/blog/covers/'+slug}
})

export async function generateMetadata({params}:Props):Promise<Metadata>{
  const g=await details(params.slug)
  const title='Portadas de '+g.title
  const images=[new URL(g.covers[0].url,site).href]
  return {title,description:g.seo,alternates:{canonical:g.url},
    openGraph:{title,description:g.seo,url:g.url,images},
    twitter:{card:'summary_large_image',title,description:g.seo,images}}
}

export default async function GalleryPage({params}:Props){
  const g=await details(params.slug)
  const data={
    '@context':'https://schema.org','@type':'ImageGallery',
    name:'Portadas de '+g.title,description:g.seo,url:g.url,inLanguage:'es-CO',
    publisher:{'@id':site+'/#tienda','@type':'OnlineStore',name:'La Tienda de Comics',url:site},
    image:g.covers.slice(0,12).map(c=>({'@type':'ImageObject',contentUrl:new URL(c.url,site).href,name:g.title+' #'+c.n})),
    breadcrumb:{'@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:'Inicio',item:site},
      {'@type':'ListItem',position:2,name:'Galerías de cómics',item:site+'/blog'},
      {'@type':'ListItem',position:3,name:g.title,item:g.url}
    ]}
  }
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,'\\u003c')}}/>
    <GalleryClient slug={params.slug} title={g.title} description={g.description} covers={g.covers} external={g.source_type==='coverbrowser'}/>
  </>
}
