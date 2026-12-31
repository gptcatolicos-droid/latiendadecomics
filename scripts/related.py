from playwright.sync_api import sync_playwright
root='https://www.latiendadecomics.com'
path='/producto/superman-the-definitive-history'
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
 for width,height in [(1440,900),(1280,720),(390,670),(320,568)]:
  p.set_viewport_size({'width':width,'height':height})
  p.wait_for_timeout(250)
  assert p.evaluate('document.documentElement.scrollWidth')<=width
  assert p.evaluate("document.querySelector('.recommendations').getBoundingClientRect().top>=document.querySelector('.j-feed').getBoundingClientRect().bottom-1")
  p.get_by_role('button',name='Siguiente recomendación').click()
  p.wait_for_function("document.querySelector('.rec-track').scrollLeft>40")
  p.wait_for_timeout(500)
  p.get_by_role('button',name='Recomendación anterior').click()
  p.wait_for_function("document.querySelector('.rec-track').scrollLeft<2")
  print('::notice::Flechas y ancho',width,flush=True)
 assert p.locator('.rec-track a').count()==len(books)
 first=p.locator('.rec-track a').first
 url=first.get_attribute('href')
 assert 'COP' in first.inner_text()
 first.tap()
 p.wait_for_url(root+url)
 p.wait_for_selector('.edition h1')
 print('::notice::Nueva ficha',p.locator('.edition h1').inner_text())
 b.close()
