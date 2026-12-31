import SiteNav from '@/components/SiteNav';
import type { Metadata } from 'next';
import { galleries,site } from '@/lib/galleries'
import { words } from '@/lib/gallery-match'

export const dynamic='force-dynamic'
const title='Galerías de cómics y portadas de Marvel y DC'
const description='Explora las portadas de cómics por personaje, serie y número. Busca tu colección favorita y amplía las ilustraciones en La Tienda de Comics.'
export const metadata:Metadata={title,description,alternates:{canonical:site+'/blog'},
  openGraph:{title,description,url:site+'/blog',images:[site+'/logo.webp']}}

const FILTERS = [['all','Todo'],['marvel','Marvel'],['dc','DC Comics'],['manga','Manga']];
const MARVEL_SLUGS = new Set(['amazing-spider-man','spider-man','x-men','iron-man','thor','incredible-hulk','captain-america','wolverine','daredevil','fantastic-four','avengers','deadpool','venom','captain-marvel','black-panther','doctor-strange','punisher','uncanny-x-men','ultimate-spider-man','black-widow','hawkeye','mighty-thor','new-avengers','web-of-spider-man','spectacular-spider-man','new-mutants','x-force','guardians-of-the-galaxy','silver-surfer','thanos','doctor-doom','loki','nova','moon-knight','ghost-rider','blade','infinity-gauntlet','civil-war','secret-wars','house-of-m','annihilation','alpha-flight','excalibur','x-factor','cable','generation-x','iron-fist','conan-the-barbarian','star-wars-1977','west-coast-avengers','peter-parker-the-spectacular-spider-man','amazing-fantasy','tales-of-suspense','marvels','a-next','scarlet-witch','she-hulk','ms-marvel','black-cat','vision','dazzler','power-man-and-iron-fist','luke-cage-hero-for-hire']);
const DC_SLUGS = new Set(['batman','superman','wonder-woman','detective-comics','flash','green-lantern','aquaman','catwoman','nightwing','harley-quinn','action-comics','teen-titans','justice-league','robin','batgirl','batman-dark-knight-returns','batman-long-halloween','batman-shadow-of-the-bat','batman-legends-of-the-dark-knight','batman-chronicles','batman-gotham-knights','all-star-batman-robin-the-boy-wonder','crisis-on-infinite-earths','justice-league-america','wonder-woman-1987','green-lantern-1990','flash-1987','aquaman-1994','superman-man-of-steel','robin-ii','dc-comics-presents','adventures-into-the-unknown','sandman','watchmen','kingdom-come']);

function matchesFilter(slug: string, filter: string): boolean {
  if (filter === 'all') return true;
  if (filter === 'marvel') return MARVEL_SLUGS.has(slug);
  if (filter === 'dc') return DC_SLUGS.has(slug);
  if (filter === 'manga') return ['naruto','dragon-ball','one-piece','bleach','attack-on-titan','demon-slayer'].includes(slug);
  return true; // clásicos: show everything
}

export default async function BlogPage({searchParams}:{searchParams:{q?:string;filter?:string}}) {
  const q=typeof searchParams.q==='string'?searchParams.q.trim():''
  const filter=typeof searchParams.filter==='string'?searchParams.filter:'all'
  const list=await galleries()
  const allGalleries=list.filter(g=>matchesFilter(g.slug,filter) && words(g.title+' '+g.slug).includes(words(q)))
  const jsonLd={'@context':'https://schema.org','@type':'CollectionPage',name:title,description,url:site+'/blog',
    mainEntity:{'@type':'ItemList',itemListElement:allGalleries.map((g,i)=>({'@type':'ListItem',position:i+1,url:site+'/blog/covers/'+g.slug}))}}

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <style>{`
        .blog-card{background:white;border-radius:14px;overflow:hidden;text-decoration:none;border:1px solid #ebebeb;display:block;transition:box-shadow .15s}
        .blog-card:hover{box-shadow:0 6px 20px rgba(0,0,0,.1)}
        .filter-a{padding:9px 16px;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;border:1px solid #e0e0e0;text-decoration:none;display:inline-block;transition:all .15s;color:#555;background:white}
        .filter-a:hover{border-color:#CC0000}
        .filter-a-active{background:#CC0000!important;color:white!important;border-color:#CC0000!important}
      `}</style>

      <div style={{ minHeight:'100vh', background:'#F5F0E6' }}>
        <SiteNav activePage="blog" />

        <div style={{ maxWidth:1200, margin:'0 auto', padding:'24px 20px' }}>
          <div style={{ marginBottom:20 }}>
            <h1 style={{ fontSize:26, fontWeight:700, color:'#111', marginBottom:4 }}>Galerías de cómics</h1>
            <p style={{ fontSize:13, color:'#888' }}>
              {allGalleries.length} series · {allGalleries.reduce((sum,g)=>sum+g.total_issues,0)} portadas
            </p>
          </div>

          {/* Search + filters */}
          <div style={{ display:'flex', gap:10, marginBottom:20, flexWrap:'wrap' }}>
            <form action="/blog" method="GET" style={{ flex:1, minWidth:200, display:'flex', gap:8 }}>
              <input name="q" defaultValue={q} placeholder="Buscar serie o personaje..."
                aria-label='Buscar serie o personaje' style={{ minWidth:0, flex:1, padding:'10px 14px', border:'1px solid #e0e0e0', borderRadius:10, fontSize:14, fontFamily:'inherit', outline:'none', background:'white' }} />
              {filter !== 'all' && <input type="hidden" name="filter" value={filter} />}
              <button type="submit" style={{ padding:'10px 18px', background:'#CC0000', color:'white', border:'none', borderRadius:10, fontSize:14, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>→</button>
            </form>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              {FILTERS.map(([val,label]) => (
                <a key={val} href={`/blog?filter=${val}${q?`&q=${encodeURIComponent(q)}`:''}`}
                  className={`filter-a${filter===val?' filter-a-active':''}`}>{label}</a>
              ))}
            </div>
          </div>

          {/* Grid */}
          {allGalleries.length === 0 ? (
            <div style={{ textAlign:'center', padding:60, color:'#aaa' }}>
              {q
                ? <>No se encontraron series para "{q}". <a href="/blog" style={{ color:'#CC0000', textDecoration:'none' }}>Ver todo</a></>
                : 'Todavía no hay galerías en esta categoría.'
              }
            </div>
          ) : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(min(42%, 175px), 1fr))', gap:16 }}>
              {allGalleries.map(item => (
                <a key={item.slug} href={`/blog/covers/${item.slug}`} className="blog-card">
                  <div style={{ aspectRatio:'2/3', background:'#f5f5f5', overflow:'hidden', position:'relative' }}>
                    {item.total_issues && (
                      <span style={{ position:'absolute', top:8, right:8, background:'rgba(0,0,0,.65)', color:'white', fontSize:9, fontWeight:600, padding:'2px 6px', borderRadius:4, zIndex:2 }}>
                        {item.total_issues} portadas
                      </span>
                    )}
                    <img
                      src={item.first_image_url}
                      alt={`${item.title} portadas comics`}
                      loading="lazy" referrerPolicy="no-referrer"
                      style={{ width:'100%', height:'100%', objectFit:'cover' }}
                    />
                  </div>
                  <div style={{ padding:'10px 12px 14px' }}>
                    <div style={{ fontSize:12, fontWeight:600, color:'#222', lineHeight:1.35, marginBottom:4, display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize:11, color:'#aaa' }}>Ver portadas →</div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>

        {/* JARVIS sticky */}
        <div style={{ position:'sticky', bottom:0, background:'rgba(13,13,13,.97)', backdropFilter:'blur(8px)', borderTop:'1px solid #222', padding:'10px 16px', display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
          <span style={{ fontSize:18 }}>🤖</span>
          <span style={{ flex:1, fontSize:12, color:'rgba(255,255,255,.6)', minWidth:120 }}>
            <b style={{ color:'#fff' }}>Jarvis IA:</b> ¿Buscas un cómic? Te ayudo a encontrarlo.
          </span>
          <a href="/comicsIA" style={{ background:'#0D0D0D', color:'#fff', borderRadius:6, padding:'6px 12px', fontSize:12, textDecoration:'none', border:'1px solid rgba(255,255,255,.2)' }}>Preguntarle a Jarvis</a>
          <a href="/catalogo" style={{ background:'#CC0000', color:'#fff', borderRadius:6, padding:'6px 12px', fontSize:12, textDecoration:'none', fontWeight:600 }}>Ver Catálogo</a>
          <a href="/" style={{ color:'rgba(255,255,255,.4)', fontSize:12, textDecoration:'none' }}>Inicio</a>
        </div>
      </div>
    </>
  );
}
