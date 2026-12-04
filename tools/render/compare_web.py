"""Capture real GLB viewer pixels beside the approved Blender stills."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:8094')
    parser.add_argument('--output', type=Path, default=Path('/home/ubuntu/appdata/claude'))
    parser.add_argument('--iteration', type=int, required=True)
    args = parser.parse_args()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/home/ubuntu/.local/bin/google-chrome', headless=True,
                                   args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for kind in ('sliding', 'garage', 'swing'):
            context = browser.new_context(viewport={'width': 1440, 'height': 1000})
            page = context.new_page()
            errors, violations = [], []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.expose_function('reportCSP', lambda value: violations.append(value))
            page.add_init_script('document.addEventListener("securitypolicyviolation",e=>reportCSP(e.violatedDirective))')
            page.goto(args.base + '/#catalog')
            page.evaluate('''async kind => {
              const module=await import('/static/gate3d.js');
              const host=document.createElement('div');host.id='comparison';
              Object.assign(host.style,{position:'fixed',left:'0',top:'0',width:'1440px',height:'900px',zIndex:'2147483647'});
              document.body.append(host);
              window.preview=module.createGate(host,{type:kind,width:kind==='garage'?3000:4000,height:kind==='garage'?2200:kind==='swing'?1900:2000,color:'#383e42',paused:true});
              host.querySelector('button').style.display='none';
            }''', kind)
            page.wait_for_function('()=>document.querySelector("#comparison canvas")?.dataset.frames', timeout=60000)
            canvas = page.locator('#comparison canvas')
            path = args.output / f'glb_web_{kind}_{args.iteration}.png'
            canvas.screenshot(path=str(path))
            result = Image.new('RGB', (1440, 482), 'white')
            for x, source in ((0, args.output / f'blender_{kind}.png'), (720, path)):
                with Image.open(source) as image:
                    result.paste(image.convert('RGB').resize((720, 450)), (x, 32))
            draw = ImageDraw.Draw(result)
            draw.text((16, 8), 'Approved Blender still', fill='black')
            draw.text((736, 8), f'Native PBR WebGL - iteration {args.iteration}', fill='black')
            result.save(args.output / f'glb_vs_still_{kind}.png')
            result.save(args.output / f'glb_comparison_{kind}_{args.iteration}.png')
            print(json.dumps({'type': kind, 'iteration': args.iteration, **canvas.evaluate('(c)=>({...c.dataset})'), 'errors': errors, 'csp': violations}), flush=True)
            assert not errors and not violations
            page.evaluate('preview.dispose()')
            context.close()
        browser.close()


if __name__ == '__main__':
    main()
