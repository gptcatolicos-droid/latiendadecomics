import json,urllib.request as http,xml.etree.ElementTree as et,re,html
root='https://www.latiendadecomics.com'
def read(url):
 with http.urlopen(url,timeout=25) as r:return r.read().decode()
urls=[x.text for x in et.fromstring(read(root+'/sitemap.xml')).findall('.//{*}loc') if 'batman' in x.text and 'justice' in x.text]
print('::notice::',urls[:4])
for u in urls[:5]:
 p=json.loads(read(u.replace('/producto/','/api/products/')))['data']
 print('::notice::',p['title'],p.get('preventa_launch_date'),p.get('price_cop'),p.get('id'))
 s=read(u)
 print('::notice::',html.unescape(re.search('class="edition-delivery">(.{0,140})',s).group(1)))
from playwright.sync_api import sync_playwright
path='/producto/batman-justice-year-1-cover-a-regular-bruno-redondo-cover'
assert root+path in urls
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 page=b.new_page(viewport={'width':390,'height':844},timezone_id='America/Bogota',is_mobile=True,has_touch=True)
 page.goto(root+'/',wait_until='domcontentloaded')
 page.get_by_role('button',name='Rechazar',exact=True).click()
 link=page.locator('.j-books h3 a[href="'+path+'"]')
 if link.count():
  link.click()
  page.wait_for_selector('.edition-delivery')
  label=page.locator('.edition-delivery').inner_text()
  print('::notice::Móvil desde el inicio',label,flush=True)
  assert '3 de marzo de 2027' in label
 page.goto(root+path,wait_until='domcontentloaded')
 label=page.locator('.edition-delivery').inner_text()
 print('::notice::Ficha móvil directa',label,flush=True)
 assert '3 de marzo de 2027' in label and '15–30' in label
 b.close()
