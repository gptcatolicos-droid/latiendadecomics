"""No admin token is used or sent to CI. Check that private pages are inaccessible."""
import urllib.request as http
from urllib.error import HTTPError
from urllib.parse import urlparse
import json
from collections import Counter

root='https://www.latiendadecomics.com'
for path in ['/jarvis','/jarvis/checkout','/admin']:
    with http.urlopen(root+path,timeout=20) as resp:
        html=resp.read()
        redirect=urlparse(resp.url).path
        print('::notice::',path,redirect,resp.status)
        assert redirect=='/admin/login' or b'/admin/login' in html
for path in ['/api/jarvis/chat','/api/jarvis/quote','/api/admin/seo']:
    try:
        http.urlopen(root+path,b'{}',timeout=15)
        raise AssertionError(path)
    except HTTPError as e:
        print('::notice::',path,e.code)
        assert e.code==401
with http.urlopen(root+'/api/products?limit=200',timeout=20) as resp:
    rows=json.load(resp)['data']['items']
    print('::notice::Catálogo',len(rows),Counter(x.get('universe') for x in rows), Counter(x['category'] for x in rows))
    assert len(rows)>0
with http.urlopen(root+'/api/payments/options',timeout=15) as resp:
    methods=json.load(resp)
    print('::notice::Pasarelas con credenciales', [k for k in ('bold','mercadopago','paypal') if methods.get(k)])
