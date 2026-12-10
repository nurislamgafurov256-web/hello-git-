"""Matched, deterministic main/configurator captures for the garage rebuild."""
import argparse
import os
import subprocess
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.getenv('GARAGE_CAPTURE_DIR', '/home/ubuntu/appdata/garage3d-v2'))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('phase', choices=('before', 'after'))
    args = parser.parse_args()
    source = (subprocess.check_output(['git', 'show', '3306931:static/gate3d.js'], cwd=ROOT).decode()
              if args.phase == 'before' else (ROOT / 'static/gate3d.js').read_text())
    source = source.replace('  update(initial);', '''
      host.__capture = {freeze(p){paused=true;manual=null;pose(p);resizeModel();pose(p);
        if(typeof aimTarget !== 'undefined'){target.copy(aimTarget);direction.copy(aimDirection);}render();},
        get ready(){return loaded;}};
      update(initial);''')
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'),
            args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for width in (1440, 390):
            page = browser.new_page(viewport={'width': width, 'height': 1200}, device_scale_factor=1)
            page.route('**/gate3d.js', lambda route: route.fulfill(body=source, content_type='text/javascript'))
            page.goto('http://127.0.0.1:8094/#config')
            canvas = page.locator('#configPreview canvas')
            expect(canvas).to_have_attribute('data-model', 'garage', timeout=90000)
            host = page.locator('#configPreview .gate-preview')
            for w, h in ((2000, 1800), (4000, 2500), (6000, 3500)):
                for key, value in (('width', w), ('height', h)):
                    page.locator(f'#configControls [name={key}]').fill(str(value))
                    page.locator(f'#configControls [name={key}]').press('Tab')
                for color in ('7016', 'wood'):
                    page.locator(f'#configControls label:has([name=color][value="{color}"])').click()
                    for pose, label in ((0, 'closed'), (1, 'open')):
                        host.evaluate('(el,p)=>el.__capture.freeze(p)', pose)
                        canvas.scroll_into_view_if_needed()
                        page.evaluate('scrollTo(0,0)')
                        page.wait_for_timeout(250)
                        path = OUT / f'{args.phase}_config_{width}_{w}x{h}_{color}_{label}.png'
                        page.screenshot(path=str(path))
                        print(path, flush=True)
            if width == 1440:
                page.goto('http://127.0.0.1:8094/#home')
                hero = page.locator('#banner .hero-film')
                expect(hero.locator('canvas')).to_have_attribute('data-model', 'garage', timeout=90000)
                for pose, label in ((0, 'closed'), (1, 'open')):
                    hero.evaluate('(el,p)=>el.__capture.freeze(p)', pose)
                    page.wait_for_timeout(250)
                    path = OUT / f'{args.phase}_hero_{width}_{label}.png'
                    page.screenshot(path=str(path))
                    print(path, flush=True)
            page.close()
        browser.close()


if __name__ == '__main__':
    main()
