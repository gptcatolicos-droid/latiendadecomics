import urllib.request as http,xml.etree.ElementTree as et,re
root='https://www.latiendadecomics.com'
def read(url):
 with http.urlopen(url,timeout=25) as r:
  assert r.status==200
  return r.read().decode()
series=[x.text for x in et.fromstring(read(root+'/sitemap.xml')).findall('.//{*}loc') if '/blog/covers/' in x.text]
total=0
rows=[]
for url in series:
 html=read(url)
 n=html.count('class="cover-thumb"')
 rows.append(url.split('/')[-1]+'='+str(n))
 total+=n
 assert n>0 and 'rel="canonical" href="'+url+'"' in html and 'ImageGallery' in html and 'noindex' not in html and len(re.findall('<h1',html))==1,url
print('::notice::',len(series),total,rows)
