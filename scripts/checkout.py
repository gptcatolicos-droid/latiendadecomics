from playwright.sync_api import sync_playwright
root='https://www.latiendadecomics.com'
slug='batman-under-the-red-hood-the-deluxe-edition'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page()
 calls=[]
 p.route('**/api/orders',lambda route:(calls.append(route.request.post_data_json),route.fulfill(status=201,json={'success':True,'data':{'payment_init_point':'https://www.mercadopago.com.co/checkout/v1/redirect?pref_id=simulated'}})))
 p.route('https://www.mercadopago.com.co/**',lambda route:route.fulfill(status=200,body='Prueba'))
 assert p.request.get(root+'/api/payments/options').json()=={'mercadopago':True}
 items=p.request.get(root+'/api/products?limit=200').json()['data']['items']
 print('::notice::Publicados',len(items),'fijos con precio COP',sum(bool(i['fixed_cop'] and i['price_cop']>0) for i in items))
 assert p.goto(root+'/checkout/vista/'+slug,wait_until='domcontentloaded').ok
 p.wait_for_selector('.pay')
 p.get_by_role('button',name='Rechazar',exact=True).click(timeout=10000)
 p.wait_for_function("document.querySelector('.cart-line img')?.naturalWidth>0")
 for width,height in [(390,844),(1360,740)]:
  p.set_viewport_size({'width':width,'height':height})
  assert p.evaluate('document.documentElement.scrollWidth')<=width
 print('::notice::Vista previa',p.locator('aside').inner_text().replace('\n',' ')[:290])
 assert p.locator('.store-links a').count()>=5
 p.locator('.pay').click()
 assert not calls and p.locator('[role=status]').count()
 p.goto(root+'/producto/'+slug,wait_until='domcontentloaded')
 p.get_by_role('button',name='Agregar al carrito').click()
 p.get_by_role('button',name='Carrito (1)').click()
 p.wait_for_url('**/checkout')
 p.wait_for_selector('.pay')
 for name,v in [('email','test@example.com'),('name','Prueba Prueba'),('address-level2','Bogotá'),('street-address','Calle 123')]:
  p.locator('[autocomplete="'+name+'"]').fill(v)
 p.locator('.pay').click()
 p.wait_for_url('https://www.mercadopago.com.co/**')
 assert len(calls)==1
 print('::notice::Paso de prueba al proveedor interceptado',calls[0]['expected_cop'],'COP')
 p.goto(root+'/',wait_until='domcontentloaded')
 p.wait_for_selector('.jarvis .j-books h3 a',timeout=12000)
 print('::notice::Novedades',p.locator('.j-books h3').count())
 for w,h in [(390,844),(1360,740)]:
  p.set_viewport_size({'width':w,'height':h})
  print('::notice::Pantalla',w,p.evaluate('document.documentElement.scrollWidth'))
  assert p.evaluate('document.documentElement.scrollWidth')<=w
  assert p.locator('input[name=message]').bounding_box()['y']<h
 assert not p.locator('a[href="/admin"]').count()
 p.get_by_role('button',name='Carrito (1)').click()
 assert p.locator('.jarvis footer a').get_attribute('href')=='/checkout'
 p.get_by_role('button',name='← Productos').click()
 with p.expect_response('**/api/tienda/chat',timeout=40000) as reply:
  p.locator('input[name=message]').fill('Batman')
  p.locator('input[name=message]').press('Enter')
 result=reply.value.json()
 print('::notice::Jarvis',reply.value.status,len(result.get('products',[])),result.get('text','')[:125])
 assert reply.value.ok and result['products'] and result['text']
 p.locator('.j-books h3 a').filter(has_text='Batman').first.click()
 p.wait_for_selector('.edition h1')
 print('::notice::Ficha integrada',p.locator('.edition h1').inner_text())
 p.locator('.edition .edition-cart').click()
 p.get_by_role('button',name='Carrito (2)').click()
 p.locator('.jarvis footer a').click()
 p.wait_for_url('**/checkout')
 p.wait_for_selector('.cart-line')
 assert len(calls)==1
 print('::notice::Carrito compartido y checkout real accesible sin enviar pedidos')
 b.close()
