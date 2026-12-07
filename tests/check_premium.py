"""Optional integration checks against an isolated app and Telegram stand-in."""
import gzip
import os
import re
import time
from pathlib import Path

import httpx
from browser_modules import module_evaluate

from playwright.sync_api import expect, sync_playwright
from check_hero_video import check_hero, check_glb_hero


BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
OUT = Path(os.getenv('PREMIUM_OUT', '/home/ubuntu/appdata/claude'))


def rendered(page, selector):
    canvas = page.locator(selector)
    expect(canvas).to_be_visible(timeout=30000)
    expect(canvas).to_have_attribute('data-frames', re.compile(r'\d+'), timeout=30000)
    fallback = canvas.locator('..').locator('.gate-fallback')
    expect(fallback).to_be_hidden()
    expect(fallback).to_have_css('display', 'none')
    return canvas


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'), headless=True,
            args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        )
        check_hero(browser, BASE, OUT)
        check_glb_hero(browser, BASE, OUT)
        errors, violations = [], []
        context = browser.new_context(viewport={'width': 1440, 'height': 1100}, device_scale_factor=3)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
        page.expose_function('reportViolation', lambda value: violations.append(value))
        page.add_init_script("document.addEventListener('securitypolicyviolation',event=>window.reportViolation(event.violatedDirective))")
        requested = []
        page.on('request', lambda request: requested.append(request.url))
        page.set_viewport_size({'width': 1440, 'height': 1400})
        page.goto(BASE + '/#config')
        canvas = rendered(page, '#configPreview .gate-canvas')
        assert any('three.module' in url for url in requested)
        assert not any('/static/video/' in url and '_loop' in url for url in requested)
        print('Configurator: GLB/Three.js loads in #config; no hero video download on direct config navigation.')
        controls = page.locator('#configControls')
        # Independent calculation from RAW checks the public estimate formula.
        expected = module_evaluate(page, '''() => {
          const median = xs => {xs.sort((a,b)=>a-b);const n=xs.length;return n%2?xs[(n-1)/2]:(xs[n/2-1]+xs[n/2])/2;};
          const rows=RAW.filter(r=>r[0]==="garage"), rate=median(rows.filter(r=>!r[8]).map(r=>r[5]/(r[2]*r[3]/1e6)));
          const extra=median(rows.filter(r=>r[8]).map(r=>Math.max(0,r[5]-rate*r[2]*r[3]/1e6)));
          return Math.round((rate*3*2.2+extra)/100)*100;
        }''')
        assert module_evaluate(page, '() => configEstimate(configuration)') == expected
        assert expected > 0 and module_evaluate(page, '() => median([])') == 0
        expect(controls.locator('[name=type]')).to_have_count(0)
        controls.locator('[name=width]').fill('4200')
        controls.locator('[name=height]').fill('2200')
        controls.locator('[name=color][value="8017"]').check()
        automated = module_evaluate(page, '() => configEstimate(configuration)')
        controls.locator('[name=automation]').uncheck()
        assert module_evaluate(page, '() => configEstimate(configuration)') <= automated
        controls.locator('[name=automation]').check()
        controls.locator('[name=width]').fill('99000')
        controls.locator('[name=width]').press('Tab')
        assert controls.locator('[name=width]').input_value() == '6000'
        controls.locator('[name=height]').fill('1')
        controls.locator('[name=height]').press('Tab')
        assert controls.locator('[name=height]').input_value() == '1800'
        controls.locator('[name=width]').fill('4200')
        controls.locator('[name=height]').fill('2200')
        box = canvas.bounding_box()
        page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        page.mouse.down(); page.mouse.move(box['x'] + box['width'] / 2 + 80, box['y'] + box['height'] / 2 - 30, steps=8); page.mouse.up()
        canvas.focus(); canvas.press('ArrowLeft')
        page.locator('h1').click()
        rendered(page, '#configPreview .gate-canvas')
        page.screenshot(path=str(OUT / 'premium_config_1440.png'), scale='css')
        page.set_viewport_size({'width': 390, 'height': 1850})
        rendered(page, '#configPreview .gate-canvas')
        page.screenshot(path=str(OUT / 'premium_config_390.png'), scale='css')
        print('Configurator: SVG fallback display:none with WebGL at 1440/390; screenshots refreshed.')
        page.set_viewport_size({'width': 390, 'height': 1000})
        bar = page.locator('.mobile-contact')
        expect(bar).to_be_visible()
        assert bar.locator('a').get_attribute('href') == page.locator('.hm-phone').get_attribute('href')
        controls.locator('[name=width]').focus()
        expect(bar).to_be_hidden()
        page.locator('h1').click()
        expect(bar).to_be_visible()
        page.locator('[data-config-lead]').click()
        expect(bar).to_be_hidden()
        form = page.locator('#layer form')
        assert form.locator('[name=door]').input_value() == 'Гаражные ворота'
        assert form.locator('[name=opening_size]').input_value() == '4200×2200'
        product = form.locator('[name=product]').input_value()
        assert len(product) <= 240 and '8017' in product and 'ориентировочно от' in product
        assert module_evaluate(form, '(form) => leadPayload(form).product') == product
        form.locator('[name=door]').select_option(label='Автоматика')
        assert module_evaluate(form, '(form) => !("product" in leadPayload(form))')
        form.locator('[name=door]').select_option(label='Гаражные ворота')
        for size in ('4200 × 2200', '4200x2200', '4200 х 2200', '4 200×2 200', '4200*2200'):
            form.locator('[name=opening_size]').fill(size)
            assert module_evaluate(form, '(form) => leadPayload(form).product') == product, size
        print('Equivalent dimensions: spaced ×, Latin x, Cyrillic х, grouped thousands and * retain the configuration summary.')
        for initial, equivalent, changed in (
            ('4200,5×2200', '4200.5 x 2200', '4200.6×2200'),
            ('4200.5 x 2200', '4 200,50 х 2 200,0', '4200.5×2201'),
            ('  по замеру  ', 'по замеру', 'новый замер'),
        ):
            module_evaluate(form, '''(form, size) => {
              form.dataset.configOpening = normalizedOpeningSize(size) ?? size.trim();
              form.elements.opening_size.value = size;
            }''', initial)
            assert module_evaluate(form, '(form) => leadPayload(form).product') == product
            assert form.get_attribute('data-config-opening') != 'null'
            form.locator('[name=opening_size]').fill(equivalent)
            assert module_evaluate(form, '(form) => leadPayload(form).product') == product
            form.locator('[name=opening_size]').fill(changed)
            assert module_evaluate(form, '(form) => !("product" in leadPayload(form))')
        form.evaluate('(form) => form.dataset.configOpening = "4200×2200"')
        print('Fractional dimensions: comma/dot and decimal formatting retain summary; unparseable sizes use trimmed raw equality; actual changes omit summary.')
        form.locator('[name=opening_size]').fill('')
        assert module_evaluate(form, '(form) => !("product" in leadPayload(form))')
        form.locator('[name=opening_size]').fill('4200×2200')
        assert module_evaluate(form, '(form) => leadPayload(form).product') == product
        form.locator('[name=opening_size]').fill('4300×2300')
        assert module_evaluate(form, '(form) => !("product" in leadPayload(form))')
        # Existing validation: consent and name/phone still required.
        assert not form.evaluate('(form) => form.checkValidity()')
        phone = '+7999' + str(int(time.time()) % 10000000).zfill(7)
        form.locator('[name=name]').fill('Премиум Проверка')
        form.locator('[name=phone]').fill(phone)
        form.locator('[name=consent]').check()
        page.wait_for_timeout(4000)
        with page.expect_response(lambda response: response.url.endswith('/api/lead') and response.request.method == 'POST') as response:
            form.locator('button[type=submit]').click()
        assert response.value.status == 200, response.value.text()
        expect(form.locator('.ok-msg')).to_have_text('Спасибо! Заявка отправлена, мы скоро перезвоним.')
        expect(form).to_have_class(re.compile('is-success'))
        close = page.locator('#layer .x')
        expect(form.locator('.success-box')).to_be_focused()
        for key in ('Tab', 'Shift+Tab', 'Tab'):
            page.keyboard.press(key)
            expect(close).to_be_focused()
        print('Modal success: status receives focus; Tab moves to Close and Tab/Shift+Tab stay inside the dialog.')
        form.locator('.success-box').evaluate('(el) => Promise.all(el.getAnimations({subtree:true}).map(animation=>animation.finished))')
        page.screenshot(path=str(OUT / 'premium_success_390.png'), scale='css')
        page.keyboard.press('Escape')
        expect(bar).to_be_visible()
        print('Configurator: garage only, bounded sizes, swatches, automation, estimate, pointer/keyboard rotation and protected lead passed.')
        print('Mobile: phone link, callback bar, editing/modal hiding and success state passed.')
        messages = httpx.get('http://127.0.0.1:8091/messages').json()
        message = next(item['text'] for item in reversed(messages) if phone in item['text'])
        assert 'Форма: Конфигуратор' in message and 'Гаражные ворота' in message
        assert 'Размер проёма: 4300×2300' in message and 'Товар:' not in message
        print('Quote edits: unchanged/restored specs retain summary; changed type, empty or changed size omit it; edited lead delivered without stale estimate.')
        print('Mock received:\n' + message)
        context.close()
        for route in ('catalog', 'item-1001', 'cart', 'calc'):
            isolated = browser.new_context()
            other = isolated.new_page(); requests = []
            other.on('request', lambda request: requests.append(request.url) if 'gate3d' in request.url or 'three.module' in request.url or ('/static/video/' in request.url and '_loop' in request.url) else None)
            other.goto(BASE + '/#' + route); other.wait_for_load_state('networkidle')
            assert not requests, (route, requests)
            isolated.close()
        print('Lazy loading: no gate3d/three/video requests on direct catalog, product, cart or calc routes.')
        for mode in ('reduced', 'saveData', 'lowMemory', 'noWebGL'):
            fallback = browser.new_context(reduced_motion='reduce' if mode == 'reduced' else 'no-preference')
            if mode == 'saveData': fallback.add_init_script('Object.defineProperty(navigator,"connection",{value:Object.assign(new EventTarget(),{saveData:true})})')
            if mode == 'lowMemory': fallback.add_init_script('Object.defineProperty(navigator,"deviceMemory",{value:1})')
            if mode == 'noWebGL': fallback.add_init_script('const getContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith("webgl")?null:getContext.call(this,type,...args)}')
            other = fallback.new_page(); requests = []
            other.on('request', lambda request: requests.append(request.url) if 'three.module' in request.url else None)
            other.goto(BASE + '/#config'); other.wait_for_load_state('networkidle')
            expect(other.locator('#configPreview .gate-fallback svg')).to_be_visible()
            assert other.locator('.gate-canvas').count() == 0 and not requests
            fallback.close()
        print('Fallbacks: reduced motion, Save-Data, memory <2 GB and no WebGL retain SVG without Three.js.')
        no_js = browser.new_context(java_script_enabled=False)
        other = no_js.new_page(); other.goto(BASE)
        expect(other.locator('noscript form')).to_be_visible()
        no_js.close()
        print('No-JS: native lead form visible.')
        print('Console errors:', errors)
        print('CSP violations:', violations)
        assert not errors and not violations
        browser.close()
    root = Path(__file__).resolve().parents[1]
    for name in ('vendor/three.module.min.js', 'gate3d.js'):
        data = (root / 'static' / name).read_bytes()
        print(f'{name}: {len(data)} bytes raw; {len(gzip.compress(data, mtime=0))} bytes gzip')


if __name__ == '__main__':
    main()
