"""Sample every published sitemap URL at low concurrency."""
from html.parser import HTMLParser
import urllib.request, urllib.parse, xml.etree.ElementTree as ET, time, collections
root='https://www.latiendadecomics.com'
class Doc(HTMLParser):
    canonical=''
    title=False
    description=False
    noindex=False
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if tag=='link' and d.get('rel')=='canonical': self.canonical=d.get('href','')
        if tag=='title': self.title=True
        if tag=='meta' and d.get('name')=='description': self.description=bool(d.get('content'))
        if tag=='meta' and d.get('name')=='robots' and 'noindex' in d.get('content',''): self.noindex=True
urls=[x.text for x in ET.fromstring(urllib.request.urlopen(root+'/sitemap.xml',timeout=15).read()).findall('.//{*}loc')]
issues=collections.defaultdict(list)
assert 0<len(urls)<=300
for url in urls:
    path=url[len(root):] or '/'
    if not url.startswith(root+'/') and url!=root:
        issues['host'].append(path)
        continue
    try:
        with urllib.request.urlopen(url,timeout=10) as r:
            html=r.read(4000000).decode('utf8','replace')
            if r.status!=200 or r.url.rstrip('/')!=url.rstrip('/'):issues['redirect'].append(path)
        doc=Doc()
        doc.feed(html)
        if doc.canonical.rstrip('/')!=url.rstrip('/'):issues['canonical'].append(path)
        if not doc.title or not doc.description:issues['metadata'].append(path)
        if doc.noindex:issues['noindex'].append(path)
        if path.startswith('/producto/') and 'application/ld+json' not in html:issues['product'].append(path)
    except Exception as exc:issues[str(exc)[:50]].append(path)
    time.sleep(.22)
print('::notice::URL comprobadas',len(urls),'únicas',len(set(urls)),{k:(len(v),v[:4]) for k,v in issues.items()})
raise SystemExit(bool(issues))
