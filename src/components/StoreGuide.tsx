import StoreFooter from './StoreFooter'
import './guide.css'

export default function StoreGuide({children}:{children:React.ReactNode}) {
  return <div className="guide">
    <header>
      <a href="/"><img src="/logo.webp" width="155" alt="La Tienda de Comics"/></a>
      <nav><a href="/catalogo">Catálogo</a><a href="/blog">Galerías</a><a href="/mis-pedidos">Mis pedidos</a></nav>
    </header>
    <main>{children}</main>
    <StoreFooter/>
  </div>
}
