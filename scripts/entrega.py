from playwright.sync_api import sync_playwright
root='https://www.latiendadecomics.com'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page()
 def check(selector):
  badge=p.locator(selector+' .shop-immediate').first
  badge.wait_for(timeout=15000)
  for width in (320,390,1440):
   p.set_viewport_size({'width':width,'height':840})
   p.wait_for_timeout(400)
   badge.scroll_into_view_if_needed()
   box=badge.bounding_box()
   print('::notice::',selector,width,box,flush=True)
   assert box['x']>=0 and box['x']+box['width']<=width and box['height']>=20
   assert badge.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
   assert p.evaluate('document.documentElement.scrollWidth')<=width
 p.goto(root+'/',wait_until='domcontentloaded')
 p.get_by_role('button',name='Rechazar',exact=True).click()
 check('.j-books')
 card=p.locator('.j-books section').filter(has=p.locator('.shop-immediate')).filter(has_text='%').first
 path=card.locator('h3 a').get_attribute('href')
 print('::notice::',path,card.text_content(),flush=True)
 assert '2–4' in card.text_content()
 card.locator('h3 a').click()
 check('.edition-info')
 p.goto(root+path,wait_until='domcontentloaded')
 check('.edition-info')
 assert p.locator('.edition-info .shop-sticker').count()==2
 p.goto(root+'/catalogo',wait_until='domcontentloaded')
 check('body')
 b.close()
