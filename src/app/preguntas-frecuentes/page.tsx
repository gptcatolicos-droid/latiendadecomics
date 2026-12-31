import StoreGuide from '@/components/StoreGuide'
import {questions} from '@/lib/store-guide'
import {site} from '@/lib/galleries'

const url=site+'/preguntas-frecuentes'
const title='Preguntas frecuentes sobre comprar cómics en Colombia'
const description='Consulta cómo elegir ediciones, pagar en pesos con Mercado Pago, reservar preventas y seguir tus pedidos en La Tienda de Comics.'
export const metadata={title,description,alternates:{canonical:url},openGraph:{title,description,url}}

export default function FAQ(){
  const data={'@context':'https://schema.org','@type':'FAQPage',url,
    mainEntity:questions.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
  return <StoreGuide>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data)}}/>
    <a href="/">← La Tienda de Comics</a>
    <h1>Preguntas <span>frecuentes</span></h1>
    {questions.map(([q,a,path,label],i)=><details key={q} open={i===0}>
      <summary>{q}</summary><p>{a}</p><a href={path}>{label} →</a>
    </details>)}
    <p>¿Tienes otra pregunta? <a href="/contacto">Contacta con la tienda</a></p>
  </StoreGuide>
}
