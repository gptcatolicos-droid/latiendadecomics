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
    p.goto(root+'/',wait_until='domcontentloaded')
    p.get_by_role('button',name='Rechazar',exact=True).click(timeout=15000)
    assert not hits and not p.locator('script[src*="googletagmanager.com"]').count()
    p.evaluate("localStorage.removeItem('ltc_analytics_consent')")
    p.reload(wait_until='domcontentloaded')
    p.get_by_role('button',name='Aceptar',exact=True).click(timeout=15000)
    p.wait_for_timeout(8500)
    print('::notice::GA4 después de aceptar, eventos interceptados',hits[:5], 'fichas',p.locator('a[href^="/producto/"]').count(),'imágenes cargadas',p.locator('a[href^="/producto/"] img').evaluate_all('imgs=>imgs.filter(i=>i.naturalWidth>0).length'))
    kws=p.locator('meta[name=keywords]').get_attribute('content')
    print('::notice::SEO',p.title(),kws)
    assert all(x in kws.split(',') for x in ['tienda de cómics','tienda comics','tienda de cómics Colombia','Marvel Comics','DC Comics'])
    p.locator('.j-books h3 a').first.click()
    p.wait_for_selector('.edition h1')
    p.locator('.edition-cart').click()
    p.wait_for_timeout(6500)
    print('::notice::Visita y carrito',hits[:10])
    p.locator('.edition-home').click()
    p.wait_for_selector('.recent-grid a')
    assert p.get_by_role('button',name='Carrito (1)').count()
    p.locator('.j-recent button').first.click()
    assert not p.locator('.recent-grid').count()
    print('::notice::Inicio por logo, carrito y borrado verificados')
    p.goto(root+'/mis-pedidos')
    for w in [320,390,1280]:
        p.set_viewport_size({'width':w,'height':760})
        assert p.evaluate('document.documentElement.scrollWidth')<=w
        assert p.locator('.orders-shop header img').is_visible() and p.locator('.store-links').is_visible()
    print('::notice::Mis pedidos verificado')
    browser.close()
    assert hits and all(mid=='G-XMFFP52YTV' for mid,event in hits)
    assert {'view_item','view_item_list','page_view','add_to_cart'}<={event for mid,event in hits}
