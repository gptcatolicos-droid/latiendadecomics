"""Check public store pages from CI, without credentials or checkout operations."""
import json, re, socket, subprocess, urllib.request, urllib.error, urllib.parse, xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.robotparser import RobotFileParser

root = 'https://www.latiendadecomics.com'
errors = []
import atexit
notes=[]
atexit.register(lambda:print("::notice::"+" | ".join(notes)))
def report(*args):
    message=' '.join(map(str,args)).replace('%','%25').replace('\r','%0D').replace('\n','%0A')
    notes.append(message)
for hostname in ['latiendadecomics.com','www.latiendadecomics.com','latiendadecomics.onrender.com']:
    try:
        report(hostname, socket.gethostbyname_ex(hostname))
    except OSError as exc:
        report(hostname,str(exc))
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def check(ok, message):
    if not ok:
        errors.append(message)

def get(path, apex=False):
    host = root.replace('www.', '') if apex else root
    try:
        r = urllib.request.build_opener(NoRedirect).open(host + path, timeout=20)
    except urllib.error.HTTPError as exc:
        r = exc
    except Exception as exc:
        report(host + path, str(exc)[:140])
        errors.append(path)
        return ''
    report(host + path, r.status, r.headers.get('Content-Type'))
    if apex:
        report('Redirect',r.headers.get('Location','')[:120])
        check(r.status in [301,308] and r.headers.get('Location','').rstrip('/') == (root+path).rstrip('/'), 'Redirección '+path)
        return ''
    check(r.status==200 and 'noindex' not in r.headers.get('X-Robots-Tag',''), path)
    return r.read(8000000).decode('utf-8','replace') if r.status==200 else ''

class Page(HTMLParser):
    def handle_starttag(self, tag, attrs):
        d=dict(attrs)
        if tag=='link' and d.get('rel')=='canonical':
            self.canonical=d.get('href','')
        if tag=='meta' and d.get('name')=='robots':
            check('noindex' not in d.get('content',''), 'noindex')
def page(path):
    html=get(path)
    p=Page()
    p.canonical=''
    p.feed(html)
    report('Canonical',p.canonical[:150], 'product links', html.count('href="/producto/'))
    check(p.canonical.rstrip('/')==(root+path).rstrip('/'), 'Canonical '+path)
    return html
if __import__('shutil').which('dig'):
    report('NS', subprocess.check_output(['dig','+short','NS','latiendadecomics.com'],text=True))
    report('TXT Google',b'google-site-verification=' in subprocess.check_output(['dig','+short','TXT','latiendadecomics.com']))
get('/',True)
get('/catalogo',True)
page('/')
html=page('/catalogo')
robots=get('/robots.txt')
parser=RobotFileParser()
parser.parse(robots.splitlines())
report('Robots',parser.site_maps())
check(root+'/sitemap.xml' in (parser.site_maps() or []),'robots sitemap')
xml=get('/sitemap.xml')
urls=set()
if xml.startswith('<'):
    urls={loc.text for loc in ET.fromstring(xml).findall('.//{*}loc')}
report('URLs',len(urls),'productos',sum('/producto/' in s for s in urls))
check(root+'/catalogo' in urls,'sitemap catálogo')
data=json.loads(get('/api/products?status=published&limit=200') or '{}').get('data',{})
items=data.get('items',[])
report('Publicados',data.get('total'), 'recibidos',len(items),'con imagen',sum(bool(i.get('images')) for i in items))
check(len(items)>0,'catálogo vacío')
for i in items[:3]:
    slug=i.get('slug','')
    if not re.fullmatch('[a-zA-Z0-9_-]+',slug):
        continue
    path='/producto/'+slug
    if i==items[0]: get(path,True)
    doc=page(path)
    report('Product schema', 'application/ld+json' in doc and 'Product' in doc,'in sitemap',root+path in urls)
    check(parser.can_fetch('Googlebot',root+path) and root+path in urls and 'application/ld+json' in doc,'SEO '+path)
if items:
    import tempfile
    with tempfile.TemporaryDirectory() as profile:
        browser=subprocess.run(['google-chrome','--headless','--disable-gpu','--user-data-dir='+profile,'--virtual-time-budget=18000','--dump-dom',root+'/catalogo'],capture_output=True,timeout=65)
        links=browser.stdout.count(b'href="/producto/')
        report('Enlaces en Chrome',links, 'estado',browser.returncode)
        check(links>0,'Chrome')
report('Revisar', errors)
raise SystemExit(bool(errors))
