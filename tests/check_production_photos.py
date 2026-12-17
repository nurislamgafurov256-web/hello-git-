"""Production gallery: ordered real photos and stable responsive layout."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

NAMES = ['hall-wood-panels', 'graphite-panels', 'brown-panel',
         'panel-insulation', 'white-raised-panels', 'tracks-and-rails']
BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
OUT = Path(os.getenv('PRODUCTION_PHOTOS_OUT', '/home/ubuntu/appdata/production-photos'))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'), args=['--no-sandbox'])
        for width in (1440, 820, 390):
            context = browser.new_context(viewport={'width': width, 'height': 1000 if width == 1440 else 844}, reduced_motion='reduce', is_mobile=width == 390)
            page = context.new_page()
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
            page.add_init_script('window.photoCSP=[];document.addEventListener("securitypolicyviolation",e=>photoCSP.push(e.violatedDirective))')
            page.goto(BASE + '/#production')
            page.evaluate('document.fonts.ready')
            gallery = page.locator('.production-gallery')
            images = gallery.locator('img')
            expect(images).to_have_count(6)
            assert gallery.locator('.ph').count() == 0
            assert gallery.inner_text().strip() == ''
            before = gallery.locator('figure').evaluate_all('(fs)=>fs.map(f=>({width:f.offsetWidth,height:f.offsetHeight,top:f.getBoundingClientRect().top+scrollY}))')
            for index, name in enumerate(NAMES):
                img = images.nth(index)
                assert img.get_attribute('loading') == 'lazy'
                assert img.get_attribute('alt') and any('А' <= char <= 'я' for char in img.get_attribute('alt'))
                assert img.get_attribute('src').endswith(name + '.webp')
                img.scroll_into_view_if_needed()
                img.evaluate('(img)=>img.decode()')
                assert img.evaluate('img=>img.complete && img.naturalWidth>0 && Math.max(img.naturalWidth,img.naturalHeight)<=1600 && img.width>0 && getComputedStyle(img).objectFit==="cover" && img.naturalWidth===Number(img.getAttribute("width")) && img.naturalHeight===Number(img.getAttribute("height"))')
                assert img.evaluate('img=>img.currentSrc.endsWith(".webp")')
            after = gallery.locator('figure').evaluate_all('(fs)=>fs.map(f=>({width:f.offsetWidth,height:f.offsetHeight,top:f.getBoundingClientRect().top+scrollY}))')
            assert before == after, (before, after)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert all(row['width']>0 and row['height']>0 for row in after)
            if width>600:
                assert after[0]['width']*after[0]['height'] > after[1]['width']*after[1]['height']*2
            if width in (1440,390):
                page.evaluate('scrollTo(0,0)')
                page.screenshot(path=str(OUT / f'production_{width}.png'), full_page=True)
            assert not page.evaluate('photoCSP')
            context.close()
            print(f'Production photos {width}: six ordered WebP photos, Russian alt, lazy loading, fixed dimensions, stable cover layout; no placeholders/broken images/overflow; CSP clean.', flush=True)
        browser.close()
    print('Console errors:', errors)
    assert not errors, errors


if __name__ == '__main__':
    main()
