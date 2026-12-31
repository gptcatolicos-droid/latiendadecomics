from playwright.sync_api import sync_playwright
import re
root='https://www.latiendadecomics.com'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1360,'height':800})
 p.goto(root+'/',wait_until='domcontentloaded')
 p.get_by_role('button',name='Rechazar',exact=True).click()
 with p.expect_response('**/api/tienda/chat',timeout=40000) as result:
  p.locator('input[name=message]').fill('spidermna')
  p.locator('input[name=message]').press('Enter')
 r=result.value
 data=r.json()
 model=r.headers.get('x-jarvis-model','')
 print('::notice::spidermna',r.status,model,data.get('term'),len(data.get('products',[])),data.get('text','')[:200],flush=True)
 assert 'Parece que buscas algo de Spider-Man' in data['text']
 assert data['term']=='Spider-Man' and data['products']
 assert all(x['universe']=='Marvel' for x in data['products'])
 p.locator('.j-books h3 a').filter(has_text=re.compile('spider[ -]?man',re.I)).first.click()
 p.wait_for_selector('.edition h1')
 print('::notice::Edición',p.locator('.edition h1').inner_text())
 p.wait_for_function("!document.querySelector('.edition .j-feed p').textContent.includes('Consultando')")
 with p.expect_response('**/ask',timeout=32000) as result:
  p.locator('.edition input[name=question]').fill('¿Qué tiene de especial esta edición?')
  p.locator('.edition input[name=question]').press('Enter')
 r=result.value
 editorial=r.headers.get('x-jarvis-model','')
 print('::notice::Ficha',r.status,editorial,r.json()['text'][:170],flush=True)
 assert model.startswith('gpt-5.4-mini') and editorial.startswith('gpt-5.4') and 'mini' not in editorial
 for q in ['spiderman','batmna','supermna','spidermna Noir #98765']:
  r=p.request.post(root+'/api/tienda/chat',data={'messages':[{'role':'user','content':q}]},timeout=40000)
  result=r.json()
  print('::notice::',q,result['term'],len(result['products']),flush=True)
  if q!='spidermna Noir #98765':assert result['products'] and 'Te muestro lo que tenemos' in result['text']
  else:assert not result['products'] and '98765' in result['term']
 b.close()
