from playwright.sync_api import sync_playwright
root='https://www.latiendadecomics.com'
path='/producto/dc-comics-coleccion-novelas-graficas-60-tomos'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1440,'height':900},has_touch=True)
 with p.expect_response('**/related',timeout=30000) as response:
  p.goto(root+path,wait_until='domcontentloaded')
  p.get_by_role('button',name='Rechazar',exact=True).click()
 r=response.value
 books=r.json()
 print('::notice::Jarvis',r.status,r.headers.get('x-jarvis-source'),len(books),[x['title'][:45] for x in books[:3]],flush=True)
 assert 1<=len(books)<=10 and len({x['id'] for x in books})==len(books)
 assert all(x['image'] and x['price_cop']>0 and '/producto/'+x['slug']!=path for x in books)
 p.wait_for_selector('.rec-track a')
 p.wait_for_timeout(500)
 for width,height in [(1892,1190),(1440,900),(1280,720),(390,670),(320,568)]:
  p.set_viewport_size({'width':width,'height':height})
  p.wait_for_timeout(250)
  assert p.evaluate('document.documentElement.scrollWidth')<=width
  assert p.evaluate("document.querySelector('.recommendations').getBoundingClientRect().top>=document.querySelector('.j-feed').getBoundingClientRect().bottom-1")
  metrics=p.evaluate("""()=>{const img=document.querySelector('.edition-zoom img'),r=img.getBoundingClientRect(),heading=document.querySelector('.edition h1').getBoundingClientRect(),cta=document.querySelector('.edition-actions .j-add').getBoundingClientRect();return [Math.round(Math.min(r.width,r.height*img.naturalWidth/img.naturalHeight)),Math.round(r.height),r.bottom<=heading.top&&heading.bottom<=cta.top,Math.round(cta.bottom)]}""")
  print('::notice::Galería DC',width,metrics,flush=True)
  assert metrics[2] and metrics[0]>220
  rail=p.locator('.rec-track')
  assert rail.evaluate('e=>e.scrollWidth<=e.clientWidth')
  def pair():
   return p.locator('.rec-track a').evaluate_all('els=>els.map(a=>a.getAttribute("href"))')
  first_pair=pair()
  assert len(first_pair)==2
  nxt=p.get_by_role('button',name='Siguiente recomendación')
  prev=p.get_by_role('button',name='Recomendación anterior')
  assert prev.is_disabled()
  seen=first_pair[:]
  for i in range((len(books)-1)//2):
   nxt.click()
   assert 1<=len(pair())<=2
   seen.extend(pair())
  assert nxt.is_disabled() and len(set(seen))==len(seen)==len(books)
  while prev.is_enabled():prev.click()
  assert pair()==first_pair
  p.evaluate("window.scrollTo(0,0)")
 first=p.locator('.rec-track a').first
 url=first.get_attribute('href')
 assert 'COP' in first.inner_text()
 first.tap()
 p.wait_for_url(root+url)
 p.wait_for_selector('.edition h1')
 print('::notice::Nueva ficha',p.locator('.edition h1').inner_text())
 b.close()
