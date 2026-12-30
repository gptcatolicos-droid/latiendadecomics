from playwright.sync_api import sync_playwright
import os
root='https://www.latiendadecomics.com'
slug='batman-under-the-red-hood-the-deluxe-edition'
url=root+'/producto/'+slug
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True)
    p=b.new_page()
    product=p.request.get(root+'/api/products/'+slug).json()['data']
    print('::notice::Descripción en catálogo',len(product.get('description') or ''))
    assert p.goto(url,wait_until='domcontentloaded').ok
    p.wait_for_selector('.edition-actions .j-add')
    assert p.locator('link[rel=canonical]').first.get_attribute('href')==url
    assert p.locator('h1').inner_text()==product['title']+' - La Tienda de Comics'
    assert not p.locator('a[href*="amazon"]').count()
    assert 'NaN' not in p.locator('body').inner_text()
    print('::notice::',p.locator('.edition-price').inner_text(),p.locator('h1').inner_text())
    if p.get_by_role('button',name='Rechazar',exact=True).count():p.get_by_role('button',name='Rechazar',exact=True).click()
    p.wait_for_function("document.querySelector('.edition-zoom img')?.naturalWidth>0")
    for width,height in [(1360,720),(390,844)]:
        p.set_viewport_size({'width':width,'height':height})
        p.wait_for_timeout(350)
        field=p.locator('input[name=question]').bounding_box()
        print('::notice::Ancho',width,'chat',field,'portada',p.locator('.edition-zoom img').bounding_box())
        assert p.evaluate('document.documentElement.scrollWidth')<=width
        assert field['y']+field['height']<height
    chat=p.locator('input[name=question]')
    chat.fill('¿Qué datos tienes de esta edición de Batman?')
    with p.expect_response('**/ask') as pending:chat.press('Enter')
    response=pending.value
    answer=response.json()['text']
    print('::notice::Respuesta',response.status,answer[:180].replace('\n',' '))
    assert response.status==200 and len(answer)>10 and 'no pudo conectarse' not in answer
    p.locator('.j-feed p').nth(2).wait_for()
    assert p.url==url
    b.close()
