"""Optional viewport audit; run against the isolated app with Playwright installed."""
import argparse
import json
import os
from pathlib import Path

from browser_modules import module_evaluate

from playwright.sync_api import expect, sync_playwright


SIZES = [(320, 844), (360, 844), (390, 844), (414, 896), (768, 1024),
         (1024, 1366), (844, 390), (1024, 768), (1280, 900), (1440, 1000), (1920, 1080)]
ROUTES = {'home': 'home', 'catalog': 'catalog', 'category': 'cat-garage',
          'product': 'item-1001', 'cart': 'cart', 'calc': 'calc',
          'compare': 'compare', 'fav': 'fav', 'config': 'config', 'modal': 'home', 'city': 'home', 'menu': 'home'}
METRICS = """() => {
  const visible = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const taps = [...document.querySelectorAll('a,button,summary,input[type=checkbox]')].filter(visible).filter(el => {
    const rect = (el.matches('input[type=checkbox]') ? el.closest('label') : el).getBoundingClientRect();
    return rect.width < 43.9 || rect.height < 43.9;
  }).map(el => [el.tagName, el.className, el.textContent.trim().slice(0, 32)]);
  const smallInputs = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]),select,textarea')]
    .filter(visible).filter(el => !el.closest('.honeypot') && parseFloat(getComputedStyle(el).fontSize) < 16).length;
  return {width: innerWidth, scroll: document.documentElement.scrollWidth, taps, smallInputs,
    outside: [...document.querySelectorAll('body *')].filter(visible).filter(el => el.getBoundingClientRect().right > innerWidth + 1)
      .slice(0, 8).map(el => [el.tagName, el.className])};
}"""

TAB_METRICS = """() => {
  const boxes = [...document.querySelectorAll('.side a')].map(el => {
    const range = document.createRange(); range.selectNodeContents(el);
    return {label: el.textContent, box: el.getBoundingClientRect().toJSON(), text: range.getBoundingClientRect().toJSON()};
  });
  const intersects = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5;
  const overlaps = [];
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
    if(intersects(boxes[i].box,boxes[j].box)||intersects(boxes[i].text,boxes[j].text))overlaps.push([boxes[i].label,boxes[j].label]);
  }
  const overflow = boxes.filter(({box,text}) => text.left<box.left-.5||text.right>box.right+.5).map(x=>x.label);
  const nav = document.querySelector('.side');
  return {count: boxes.length, overlaps, overflow, scrollable: nav.scrollWidth>nav.clientWidth,
    gutter: innerWidth-document.documentElement.clientWidth};
}"""


def check_category_tabs(page):
    metrics = page.evaluate(TAB_METRICS)
    assert metrics['count'] > 1
    assert not metrics['overlaps'] and not metrics['overflow'], metrics
    return metrics


def check_classic_tabs(playwright, base, out):
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'),
                                         headless=True, ignore_default_args=['--hide-scrollbars'], args=['--no-sandbox'])
    page = browser.new_page(reduced_motion='reduce')
    page.goto(base + '/#catalog')
    page.evaluate('document.fonts.ready')
    widths = sorted({width for width, _ in SIZES} | set(range(769, 801)))
    results = {}
    for width in widths:
        page.set_viewport_size({'width': width, 'height': 1000})
        for route in ('catalog', 'cat-garage'):
            page.goto(base + '/#' + route)
            expect(page.locator('.side a.on')).to_have_attribute('href', '#' + route)
            page.evaluate('document.documentElement.style.overflowY="scroll"')
            metrics = check_category_tabs(page)
            assert metrics['gutter'] > 0, metrics
            if metrics['scrollable']:
                assert page.locator('.side').evaluate('(el)=>{el.scrollLeft=el.scrollWidth;const moved=el.scrollLeft>0;el.scrollLeft=0;return moved}')
            results[f'{route}/{width}'] = metrics
            if route == 'catalog' and width in (790, 390, 1440):
                page.screenshot(path=str(out / f'tabs_fix_{width}.png'))
    browser.close()
    (out / 'tabs_classic_results.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))
    print(f'Category tabs: catalog/category at {len(widths)} widths including every pixel 769–800; classic scrollbar reserved; no box/text overlaps or label overflow; horizontal scrolling works.')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--audit', action='store_true', help='Collect baseline without screenshots or assertions')
    parser.add_argument('--extra', action='store_true', help='Check remaining information routes')
    args = parser.parse_args()
    out = Path(os.getenv('RESP_OUT', '/home/ubuntu/appdata/claude'))
    base = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
    results = {}
    routes = {name: name for name in ('sales', 'about', 'production', 'partners', 'services', 'delivery',
              'guarantee', 'faq', 'reviews', 'news', 'requisites', 'contacts', 'search', 'b2b')} if args.extra else ROUTES
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'),
                                             headless=True, args=['--no-sandbox'])
        page = browser.new_page(reduced_motion='reduce')
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
        page.goto(base)
        page.evaluate('document.fonts.ready')
        module_evaluate(page, '() => { S.cart={1001:1,1002:2,1026:3}; S.fav=[1001,1002,1026]; S.cmp=[1001,1002,1026]; S.q="ворота"; save(); }')
        for width, height in SIZES:
            size = str(width) if (width, height) != (1024, 768) else '1024x768'
            page.set_viewport_size({'width': width, 'height': height})
            for name, route in routes.items():
                page.goto(base + '/#' + route, wait_until='load')
                module_evaluate(page, '() => { closeLayer(); scrollTo(0,0); }')
                if name in ('modal', 'city', 'menu'):
                    module_evaluate(page, 'name => name === "menu" ? drawer() : openModal(name === "city" ? "city" : "calc")', name)
                metrics = page.evaluate(METRICS)
                if name in ('catalog', 'category') and not args.audit:
                    check_category_tabs(page)
                if name == 'home' and not args.audit:
                    film = page.locator('.slide.on .hero-film')
                    assert film.evaluate('(el)=>Math.abs(el.clientWidth/el.clientHeight-1.6)<.02')
                    assert page.locator('#banner canvas,#banner .gate-preview').count() == 0
                    assert page.locator('#banner video source').count() == 0
                results.setdefault(name, {})[size] = metrics
                if name == 'compare' and not args.audit:
                    assert page.locator('.cmp-wrap').evaluate('(el) => {el.scrollLeft=100; const ok=getComputedStyle(el).overflowX === "auto" && (el.scrollWidth <= el.clientWidth || el.scrollLeft > 0); el.scrollLeft=0; return ok;}')
                if name in ('modal', 'city') and not args.audit:
                    assert page.locator('.modal-in').evaluate('(el) => {el.scrollTop=el.scrollHeight; return el.scrollHeight <= el.clientHeight || el.scrollTop > 0;}')
                    page.locator('.modal-in').evaluate('(el) => el.scrollTop=0')
                if not args.audit:
                    page.screenshot(path=str(out / f'resp_{name}_{size}.png'))
        browser.close()
        if not args.audit and not args.extra:
            check_classic_tabs(playwright, base, out)
    (out / ('responsive_extra_results.json' if args.extra else 'responsive_results.json')).write_text(json.dumps(results, ensure_ascii=False, indent=2))
    print('Route | ' + ' | '.join(str(w) if (w,h)!=(1024,768) else '1024x768' for w,h in SIZES))
    for route, sizes in results.items():
        print(route + ' | ' + ' | '.join('OK' if m['scroll'] <= m['width'] else f"OVER {m['scroll']}" for m in sizes.values()))
    issues = {f'{route}/{size}': m for route, sizes in results.items() for size, m in sizes.items()
              if m['scroll'] > m['width'] or m['taps'] or m['smallInputs']}
    print('Console errors:', errors)
    print('Hero: 8:5 poster box at every viewport; reduced motion loads no video sources or hero canvas.')
    print('Issue combinations:', len(issues))
    if args.audit:
        for key, metrics in list(issues.items())[:12]:
            print(key, json.dumps(metrics, ensure_ascii=False))
    else:
        assert not issues, list(issues.items())[:3]
        assert not errors


if __name__ == '__main__':
    main()
