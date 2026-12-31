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
