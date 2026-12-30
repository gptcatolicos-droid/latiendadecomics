"""Validate server-rendered headings and links without running scripts."""
from html.parser import HTMLParser
import urllib.request, json, re

root = 'https://www.latiendadecomics.com'

class Document(HTMLParser):
    def __init__(self,path):
        super().__init__()
        self.h1, self.links, self.meta = [], [], {}
        self.inside = False
        with urllib.request.urlopen(root+path,timeout=20) as r:
            self.feed(r.read().decode('utf8'))
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if tag=='h1':
            self.h1.append('')
            self.inside=True
        if tag=='br' and self.inside: self.h1[-1]+=' '
        if tag=='a' and d.get('href','').startswith('/producto/'): self.links.append(d['href'])
        if tag=='meta': self.meta[d.get('name')]=d.get('content','')
        if tag=='link' and d.get('rel')=='canonical': self.canonical=d['href']
    def handle_endtag(self,tag):
        if tag=='h1': self.inside=False
    def handle_data(self,text):
        if self.inside:self.h1[-1]+=text

home=Document('/')
home.links=list(dict.fromkeys(home.links))

print('::notice::Portada',home.h1,home.canonical,home.meta.get('description'),len(home.links),'enlaces a fichas')
assert len(home.h1)==1 and 'Tienda de' in home.h1[0] and home.links
assert home.canonical.rstrip('/')==root
with urllib.request.urlopen(root+'/api/products?status=published&limit=200',timeout=15) as r:
    rows=json.load(r)['data']['items']
blocked=re.compile(r'\b(action figures?|figurines?|figuras?|statues?|estatuas?|funko|toys?|juguetes?|plush|busts?|t-shirts?|backpack|iron studios|art scale|model kit|dolls?)\b',re.I)
latest=sorted([x for x in rows if x.get('universe') in ('DC','Marvel') and x.get('stock') and x.get('migration_choice')!='skip' and not blocked.search(x['title']) and x['category'] in ('comics','libros','novela_grafica','manga','book','books')],key=lambda x:x['created_at'],reverse=True)
paths={'/producto/'+x['slug']: x for x in latest}
dates=[paths[p]['created_at'] for p in home.links if p in paths]
assert dates[:8]==[x['created_at'] for x in latest[:8]]
for path in home.links[:8]:
    product=Document(path)
    print('::notice::',product.h1,path)
    assert product.h1==[paths[path]['title']+' - La Tienda de Comics']
    assert product.canonical==root+path
    assert 'tienda comics' in product.meta['keywords'].split(',')
print('::notice::Orden, enlaces, marca, H1 y canónicas correctos')
