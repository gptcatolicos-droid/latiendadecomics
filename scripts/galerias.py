from playwright.sync_api import sync_playwright
import xml.etree.ElementTree as ET
import re
root='https://www.latiendadecomics.com'
def report(*args):print('::notice::',*args,flush=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page()
 def get(path):
  r=p.request.get(root+path)
  assert r.ok,(r.status,path)
  return r.text()
 urls={x.text for x in ET.fromstring(get('/sitemap.xml')).findall('.//{*}loc')}
 series={u for u in urls if '/blog/covers/' in u}
 report('Sitemap',len(urls),'galerías',len(series),sorted(x.split('/')[-1] for x in series)[:24])
 robots=get('/robots.txt')
 report('Robots',robots.replace('\n',' '))
 llms=get('/llms.txt')
 report('llms.txt',len(llms),llms[:145].replace('\n',' '))
 assert '2012' in llms and '2018' in llms and '/preguntas-frecuentes' in llms
 home=get('/')
 for path in ['/preguntas-frecuentes','/nuestra-historia','/blog','/blog/covers/venom']:
  html=get(path)
  report(path,'canonical',re.findall('<link rel="canonical" href="([^"]+)"',html),'h1',len(re.findall('<h1',html)))
  assert root+path in urls and '<h1' in html and 'href="'+root+path+'"' in html
  if 'covers' not in path:assert 'href="'+path+'"' in home
  if path=='/blog':
   links={root+x for x in re.findall('href="(/blog/covers/[^"]+)"',html)}
   assert series==links,(len(series),len(links))
  if 'venom' in path:assert 'ImageGallery' in html
  if 'preguntas' in path:assert 'FAQPage' in html and html.count('<details')>=10
 assert p.request.get(root+'/blog/covers/serie-inexistente-qa-6774').status==404
 p.goto(root+'/',wait_until='domcontentloaded')
 p.get_by_role('button',name='Rechazar',exact=True).click()
 for term in ['Venom','Spider-Man']:
  with p.expect_response('**/api/tienda/chat',timeout=40000) as result:
   p.locator('input[name=message]').fill(term)
   p.locator('input[name=message]').press('Enter')
  data=result.value.json()
  report(term,data.get('gallery'),data.get('text','')[:95])
  if data.get('gallery'):
   href='/blog/covers/'+data['gallery']['slug']
   assert root+href in series
   p.locator('.gallery-suggestion[href="'+href+'"]').first.wait_for()
  elif term=='Venom' or any('spider-man' in x for x in series):raise AssertionError(term)
 product=p.locator('.j-books h3 a').first.get_attribute('href')
 for path in ['/',product,'/blog','/blog/covers/venom','/catalogo','/mis-pedidos','/checkout','/preguntas-frecuentes','/nuestra-historia']:
  r=p.goto(root+path,wait_until='domcontentloaded')
  assert r.ok
  for width in [320,390,1440]:
   p.set_viewport_size({'width':width,'height':830})
   p.wait_for_timeout(220)
   link=p.locator('a[href="/blog"]').first
   box=link.bounding_box()
   report(path,width,box,p.evaluate('document.documentElement.scrollWidth'))
   assert box and box['x']>=0 and box['x']+box['width']<=width+1
   assert link.evaluate("a=>{let r=a.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')===a}")
   if path=='/blog/covers/venom':
    report('Venom',p.locator('.cover-thumb').count(),p.locator('header').evaluate('e=>getComputedStyle(e).backgroundColor'))
 b.close()
