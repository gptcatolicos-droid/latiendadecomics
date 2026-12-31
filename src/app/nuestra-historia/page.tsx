import StoreGuide from '@/components/StoreGuide'
import {historySummary} from '@/lib/store-guide'
import {site} from '@/lib/galleries'

const url=site+'/nuestra-historia'
const title='Nuestra historia desde 2012'
export const metadata={title,description:historySummary,alternates:{canonical:url},openGraph:{url,title,description:historySummary}}

export default function History(){
  const data={'@context':'https://schema.org','@type':'AboutPage',url,name:title,description:historySummary,
    mainEntity:{'@type':'OnlineStore','@id':site+'/#tienda',url:site,name:'La Tienda de Comics',foundingDate:'2012',award:'Mejor e-commerce de Latinoamérica 2018'}}
  return <StoreGuide>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data)}}/>
    <a href="/">← La Tienda de Comics</a>
    <h1>Nuestra <span>historia</span></h1>
    <p>Hay lectores que llegan con una lista de números que les faltan. Otros recuerdan apenas una portada. En La Tienda de Comics ayudamos a ambos a encontrar su próxima lectura.</p>
    <h2><span>2012</span> · Nacimos en Colombia</h2>
    <p>En 2012 lanzamos La Tienda de Comics, una tienda en línea para lectores y coleccionistas. Desde entonces hemos realizado más de 10.000 ventas y atendido a más de 10.000 clientes en Colombia y en otros países.</p>
    <h2><span>2018</span> · Un reconocimiento latinoamericano</h2>
    <p>En 2018 ganamos el premio a Mejor e-commerce de Latinoamérica, seis años después de abrir la tienda.</p>
    <h2>Cómo encontrar una edición hoy</h2>
    <p>Si recuerdas la ilustración, recorre las <a href="/blog">galerías de portadas</a> por serie y número. Si quieres empezar a leer a un personaje, cuéntale a <a href="/">Jarvis</a> qué historias disfrutas. Te orientará entre los cómics, libros y novelas gráficas que tenemos en el <a href="/catalogo">catálogo</a>.</p>
    <p>¿Te falta un número para completar tu colección? <a href="/contacto">Escríbenos</a> con el título y la edición que buscas.</p>
    <a href="/preguntas-frecuentes">Preguntas frecuentes sobre la tienda →</a>
  </StoreGuide>
}
