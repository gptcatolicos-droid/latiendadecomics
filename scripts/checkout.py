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
 b.close()
