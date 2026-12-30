from urllib.request import urlopen
from urllib.parse import urlparse
for host in ['latiendadecomics.com','www.latiendadecomics.com']:
 for path in ['/','/catalogo','/admin','/mis-pedidos']:
  try:
   with urlopen('https://'+host+path,timeout=12) as r:
    html=r.read().decode()
    print('::notice::',host+path,r.status,urlparse(r.url).netloc,urlparse(r.url).path,'Jarvis' if 'Escribe a Jarvis' in html else '', 'login' if '/admin/login' in html else '')
  except Exception as e:print('::warning::',host+path,str(e)[:125])
import subprocess
for host in ['latiendadecomics.com','www.latiendadecomics.com','latiendadecomics.onrender.com']:
 for kind in (['A','AAAA','NS'] if host=='latiendadecomics.com' else ['A']):
  print('::notice::',host,kind,subprocess.getoutput('dig +short '+host+' '+kind).replace('\n',' '))
for path in ['/','/producto/batman-under-the-red-hood-the-deluxe-edition']:
 print('::notice::',path,' '.join(x for x in subprocess.getoutput('curl -sSI https://latiendadecomics.com'+path).splitlines() if x.lower().startswith(('http/','location:','server:'))))
