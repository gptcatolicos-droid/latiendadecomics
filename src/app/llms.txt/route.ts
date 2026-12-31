import {historySummary} from '@/lib/store-guide'
import {galleries,site} from '@/lib/galleries'

export const dynamic='force-dynamic'
export async function GET(){
  const list=await galleries()
  const links=list.slice(0,30).map(g=>`- [${g.title.replace(/[\[\]\r\n]/g,' ')}](${site}/blog/covers/${g.slug}): ${g.total_issues} portadas.`)
  return new Response(`# La Tienda de Comics

> ${historySummary}

Tienda en línea de cómics, libros y novelas gráficas de Marvel y DC. Los precios de compra son en pesos colombianos (COP). El pago se realiza mediante Mercado Pago. Para precios, disponibilidad y plazos, consulta la ficha vigente de cada producto. Las galerías son un archivo visual y no indican existencias.

## Tienda y atención
- [Inicio y asistente Jarvis](${site}/)
- [Catálogo de cómics y libros](${site}/catalogo)
- [Preguntas frecuentes](${site}/preguntas-frecuentes)
- [Nuestra historia](${site}/nuestra-historia)
- [Contacto](${site}/contacto)
- [Condiciones de compra y devoluciones](${site}/terminos)
- [Privacidad](${site}/privacidad)

## Archivo de portadas y personajes
- [Todas las galerías](${site}/blog)
- [Personajes de Marvel y DC](${site}/personajes)
${links.join('\n')}

## Optional
- [Mapa del sitio](${site}/sitemap.xml)
`,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=300'}})
}
