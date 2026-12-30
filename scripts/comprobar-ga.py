"""Intercept GA hits before delivery, never submit orders."""
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit,parse_qs
root='https://www.latiendadecomics.com'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    p=browser.new_page()
    hits=[]
    def intercept(route):
        r=route.request
        u=urlsplit(r.url)
        if u.hostname and (u.hostname.endswith('google-analytics.com') or u.path.endswith('/collect')):
            for line in (r.post_data or '').splitlines() or ['']:
                params=parse_qs(u.query+'&'+line)
                hits.append((params.get('tid',[''])[0],params.get('en',[''])[0]))
            route.fulfill(status=204)
        else:
            route.continue_()
    p.route('**/*',intercept)
    p.goto(root+'/catalogo',wait_until='domcontentloaded')
    p.get_by_role('button',name='Rechazar',exact=True).click(timeout=15000)
    assert not hits and not p.locator('script[src*="googletagmanager.com"]').count()
    p.evaluate("localStorage.removeItem('ltc_analytics_consent')")
    p.reload(wait_until='domcontentloaded')
    p.get_by_role('button',name='Aceptar',exact=True).click(timeout=15000)
    p.wait_for_timeout(8500)
    print('::notice::GA4 después de aceptar, eventos interceptados',hits[:5], 'fichas',p.locator('a[href^="/producto/"]').count(),'imágenes cargadas',p.locator('a[href^="/producto/"] img').evaluate_all('imgs=>imgs.filter(i=>i.naturalWidth>0).length'))
    p.locator('a[href^="/producto/"]').first.click(timeout=10000)
    p.wait_for_url('**/producto/**')
    p.wait_for_timeout(8500)
    print('::notice::Ficha con atributos',p.locator('[data-shop-event]').count(),p.evaluate("Array.from(window.dataLayer||[]).filter(row=>row[0]==='event').map(row=>row[1])"))
    print('::notice::Eventos hasta la ficha',hits[:8])
    browser.close()
    assert all(mid=='G-XMFFP52YTV' for mid,event in hits)
    assert [e for m,e in hits].count('page_view')==2
    assert 'view_item' in [e for m,e in hits]
