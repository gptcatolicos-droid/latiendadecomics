from playwright.sync_api import sync_playwright
root='https://www.latiendadecomics.com'
slug='the-superman-box-set-superman-legacy'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(has_touch=True,is_mobile=True,viewport={'width':390,'height':670})
 p.goto(root+'/producto/'+slug,wait_until='domcontentloaded')
 p.get_by_role('button',name='Rechazar',exact=True).click()
 p.wait_for_function("document.querySelector('.edition-zoom img')?.naturalWidth>0")
 p.wait_for_selector('.edition-cart')
 for w,h in [(320,568),(375,640),(390,670),(430,932),(768,1024)]:
  p.set_viewport_size({'width':w,'height':h})
  p.wait_for_timeout(200)
  metrics=p.evaluate("""()=>{const img=document.querySelector('.edition-zoom img'),r=img.getBoundingClientRect(),title=document.querySelector('.edition h1').getBoundingClientRect(),price=document.querySelector('.edition-price').getBoundingClientRect(),width=Math.min(r.width,r.height*img.naturalWidth/img.naturalHeight);return [Math.round(width), Math.round(r.height),r.bottom<=title.top&&title.bottom<=price.top,document.documentElement.scrollWidth]}""")
  print('::notice::Superman',w,metrics,flush=True)
  assert metrics[0]>w*.53 and metrics[2] and metrics[3]<=w
  if w==390:p.screenshot(path='/tmp/superman.png',full_page=True)
 p.set_viewport_size({'width':390,'height':670})
 p.locator('.edition-thumbs button').nth(1).tap()
 p.wait_for_function("document.querySelector('.edition-zoom img').src===document.querySelectorAll('.edition-thumbs img')[1].src")
 p.locator('.edition-zoom').tap()
 p.wait_for_selector('dialog[open]')
 p.get_by_role('button',name='Cerrar portada').tap()
 print('::notice::Miniaturas y ampliación correctas')
 p.goto(root+'/',wait_until='domcontentloaded')
 p.locator('.j-books h3 a[href="/producto/'+slug+'"]').tap()
 p.wait_for_selector('.edition h1')
 assert p.locator('.edition-zoom').bounding_box()['width']>330
 print('::notice::Ficha desde Jarvis correcta')
 b.close()
