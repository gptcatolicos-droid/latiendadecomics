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
 print('Publicados',len(items),'fijos con precio COP',sum(bool(i['fixed_cop'] and i['price_cop']>0) for i in items))
 assert p.goto(root+'/checkout/vista/'+slug,wait_until='domcontentloaded').ok
 p.wait_for_selector('.pay')
 p.get_by_role('button',name='Rechazar',exact=True).click(timeout=10000)
 p.wait_for_function("document.querySelector('.cart-line img')?.naturalWidth>0")
 for width,height in [(390,844),(1360,740)]:
  p.set_viewport_size({'width':width,'height':height})
  assert p.evaluate('document.documentElement.scrollWidth')<=width
 print('Vista previa',p.locator('aside').inner_text().replace('\n',' ')[:290])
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
 method=p.locator(".purchase .method").inner_text()
 assert "MixingMusic" not in method and "Mercado Pago" in method
 print("::notice::Checkout",method)
 tel=p.locator('input[autocomplete=tel]')
 assert tel.is_visible() and tel.is_enabled() and tel.get_attribute('required') is not None
 for width in [320,390,1360]:
  p.set_viewport_size({'width':width,'height':820})
  assert p.evaluate('document.documentElement.scrollWidth')<=width
  assert tel.bounding_box()['width']>140
 p.locator('.pay').click()
 assert not calls
 tel.fill('palacio')
 p.locator('.pay').click()
 assert not calls and tel.get_attribute('aria-invalid')=='true'
 tel.fill('300 123 4567')
 p.locator('.pay').click()
 p.wait_for_url('https://www.mercadopago.com.co/**')
 assert len(calls)==1
 assert calls[0]['customer']['phone']=='+573001234567'
 print('::notice::Celular verificado en 320, 390 y 1360. Vacío y texto bloqueados, número normalizado. Sin pedido real.')
 print('::notice::Paso de prueba al proveedor interceptado',calls[0]['expected_cop'],'COP')
 p.goto(root+'/',wait_until='domcontentloaded')
 p.wait_for_selector('.jarvis .j-books h3 a',timeout=12000)
 print('Novedades',p.locator('.j-books h3').count())
 for w,h in [(390,844),(1360,740)]:
  p.set_viewport_size({'width':w,'height':h})
  print('Pantalla',w,p.evaluate('document.documentElement.scrollWidth'))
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
 print('::notice::Jarvis',reply.value.headers.get('x-jarvis-source'),reply.value.status,len(result.get('products',[])),result.get('text','')[:125])
 assert reply.value.ok and result['products'] and result['text']
 p.locator('.j-books h3 a').filter(has_text='Batman').first.click()
 p.wait_for_selector('.edition h1')
 print('Ficha integrada',p.locator('.edition h1').inner_text())
 p.locator('.edition .edition-cart').click()
 p.get_by_role('button',name='Carrito (2)').click()
 p.locator('.jarvis footer a').click()
 p.wait_for_url('**/checkout')
 p.wait_for_selector('.cart-line')
 assert len(calls)==1
 assert calls[0]['customer']['phone']=='+573001234567'
 print('::notice::Celular verificado en 320, 390 y 1360. Vacío y texto bloqueados, número normalizado. Sin pedido real.')
 print('::notice::Carrito compartido y checkout real accesible sin enviar pedidos')
 p.goto(root+'/',wait_until='domcontentloaded')
 p.wait_for_selector('.j-books')
 for w,h in [(320,568),(390,670),(430,932),(768,1024)]:
  p.set_viewport_size({'width':w,'height':h})
  assert p.evaluate("""()=>{const a=[...document.querySelectorAll('.j-books section')],r=x=>x.getBoundingClientRect();return document.documentElement.scrollWidth<=innerWidth&&r(document.querySelector('.jarvis form')).bottom<=r(a[0]).top&&a.every((s,i)=>r(s.querySelector('.j-add')).bottom<=r(s).bottom+1&&(!i||r(s).top>=r(a[i-1]).bottom-1))}""")
 print('::notice::Catálogo vertical y controles sin solapar en 320,390,430,768')
 p.set_viewport_size({'width':1360,'height':740})
 black=[i for i in items if 'batman black and white' in i['title'].lower()]
 if black:
  book=black[0]
  p.evaluate("x=>localStorage.setItem('ltc_cart',JSON.stringify([{...x,quantity:1,line_id:x.id,added_at:Date.now()}]))", {k:book[k] for k in ['id','title','price_cop','price_usd']})
  p.reload(wait_until='domcontentloaded')
  p.get_by_role('button',name='Carrito (1)').click()
 else:p.get_by_role('button',name='Carrito (2)').click()
 p.wait_for_selector('#cart-jarvis input')
 assert not p.locator('input[name=message]').count()
 p.wait_for_function("!document.querySelector('#cart-jarvis .j-feed p').textContent.includes('Consultando')")
 assert len(p.locator('#cart-jarvis .j-feed p').inner_text())>65
 print('::notice::Edición',p.locator('#cart-jarvis h2').inner_text(),p.locator('#cart-jarvis .j-feed p').inner_text()[:110].replace('\n',' '))
 with p.expect_response('**/ask',timeout=30000) as ask:
  p.locator('#cart-jarvis input').fill('¿De qué trata esta edición?')
  p.locator('#cart-jarvis input').press('Enter')
 print('::notice::Consulta editorial',ask.value.headers.get('x-jarvis-source'),ask.value.status,ask.value.json()['text'][:100])
 b.close()
