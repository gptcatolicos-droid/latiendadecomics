from playwright.sync_api import sync_playwright
root='https://www.latiendadecomics.com'
slug='amazing-spider-man-vol-7-1000-cover-c-variant-todd-nauck-legacy-4-part-connecting-cover'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':390,'height':844})
 calls=[]
 p.route('**/api/orders',lambda route:(calls.append(route.request.post_data_json),route.fulfill(status=400,json={'error':'Prueba'})))
 p.goto(root+'/producto/'+slug,wait_until='domcontentloaded')
 p.get_by_role('button',name='Rechazar',exact=True).click()
 p.get_by_role('button',name='Agregar al carrito').click()
 p.get_by_role('button',name='Carrito (1)').click()
 p.wait_for_url('**/checkout')
 p.wait_for_selector('.pay')
 print('::notice::Spider-Man',p.locator('aside').inner_text().replace('\n',' ')[:410],flush=True)
 assert '$58.500' in p.locator('.grand').inner_text()
 assert 'MixingMusic' not in p.locator('.method').inner_text()
 for name,v in [('email','test@example.com'),('name','Prueba Prueba'),('tel','300 123 4567'),('address-level2','Bogotá'),('street-address','Calle 123')]:
  p.locator('[autocomplete="'+name+'"]').fill(v)
 with p.expect_response('**/api/orders'):
  p.locator('.pay').click()
 assert calls[0]['expected_cop']==58500
 p.locator('select').first.select_option('US')
 assert '$58.500' in p.locator('.grand').inner_text()
 p.set_viewport_size({'width':1360,'height':820})
 for value,expected in [(180000,'$187.500'),(180001,'$180.001')]:
  p.evaluate("""value=>{const x=JSON.parse(localStorage.getItem('ltc_cart'));x[0].price_cop=value;localStorage.setItem('ltc_cart',JSON.stringify(x))}""",value)
  p.reload(wait_until='domcontentloaded')
  p.wait_for_selector('.pay')
  print('::notice::Umbral simulado',value,p.locator('.grand').inner_text().replace('\n',' '),flush=True)
  assert expected in p.locator('.grand').inner_text()
 b.close()
