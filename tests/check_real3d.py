"""GLB scene, animation, lifecycle and static-render regressions on SwiftShader."""
import argparse
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path('/home/ubuntu/appdata/claude')
BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
SOURCE = (ROOT / 'static/gate3d.js').read_text().replace('  update(initial);', '''
  host.__gateTest = { renderer, get model(){return model;}, freeze(p,draw=false){paused=true;manual=null;pose(p);if(draw)render();},
    inspect(){model.updateMatrixWorld(true);let finite=true,parts=[],leaf=new THREE.Box3();
      model.traverse(o=>{finite&&=o.matrixWorld.elements.every(Number.isFinite);
        if(o.geometry){const a=o.geometry.attributes.position;for(let i=0;i<a.array.length;i++)finite&&=Number.isFinite(a.array[i]);}
        if(o.name.startsWith('Moving_')){const b=new THREE.Box3().setFromObject(o);parts.push({name:o.name,min:b.min.toArray(),max:b.max.toArray()});}
        if(o.name.startsWith('GateGeometry_'))leaf.union(new THREE.Box3().setFromObject(o));
      });return {finite,parts,scale:model.scale.toArray(),leafHeight:leaf.getSize(new THREE.Vector3()).y};}
  };
  update(initial);''')


def instrument(context):
    context.route('**/gate3d.js', lambda route: route.fulfill(status=200, content_type='text/javascript', body=SOURCE))
    context.add_init_script('''window.contexts=[];const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){const gl=get.call(this,type,...args);
      if(type==='webgl2'&&gl&&!contexts.includes(gl))contexts.push(gl);return gl;};''')


def loaded(page, kind):
    canvas = page.locator('#configPreview canvas')
    canvas.scroll_into_view_if_needed()
    expect(canvas).to_have_attribute('data-model', kind, timeout=60000)
    return canvas


def main():
    parser = argparse.ArgumentParser(); parser.add_argument('phase', choices=('before', 'after')); args = parser.parse_args()
    errors, violations, results = [], [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'), headless=True,
                                   args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for width in (1440, 390):
            context = browser.new_context(viewport={'width': width, 'height': 1400 if width == 1440 else 1850}, device_scale_factor=3)
            instrument(context); page = context.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.expose_function('reportCSP', lambda value: violations.append(value))
            page.add_init_script('document.addEventListener("securitypolicyviolation",e=>reportCSP(e.violatedDirective))')
            page.goto(BASE + '/#config')
            for kind, count in (('garage', 4), ('sliding', 1), ('swing', 2)):
                page.locator('#configControls [name=type]').select_option(kind)
                canvas = loaded(page, kind)
                controls = page.locator('#configControls [name=automation]')
                for enabled in (False, True):
                    controls.set_checked(enabled)
                    drives = page.locator('#configPreview .gate-preview').evaluate('''h=>{
                      let groups=[];h.__gateTest.model.traverse(o=>{if(o.name.startsWith('Automation_')&&!o.parent?.name.startsWith('Automation_'))groups.push(o.visible);});return groups;
                    }''')
                    assert len(drives) == {'sliding':2,'garage':1,'swing':2}[kind] and all(value == enabled for value in drives), (kind, enabled, drives)
                assert canvas.evaluate('(c)=>c.parentElement.__gateTest.renderer.getPixelRatio()') <= 1.5
                samples = page.locator('#configPreview .gate-preview').evaluate('''(h)=>{
                  let samples=[];for(let i=0;i<=40;i++){h.__gateTest.freeze(i/40);samples.push(h.__gateTest.inspect());}h.__gateTest.freeze(0,true);return samples;
                }''')
                assert all(s['finite'] and len(s['parts']) == count for s in samples)
                requested = float(page.locator('#configControls [name=height]').input_value()) / 1000
                assert abs(samples[0]['leafHeight'] - requested) / requested < .01, (kind, samples[0]['leafHeight'], requested)
                if kind == 'garage':
                    assert all(part['max'][1] < 2.9 and not(part['max'][1]>2.32 and part['max'][2]>-.4) for s in samples for part in s['parts'])
                    page.locator('#configPreview .gate-preview').evaluate('(h)=>h.__gateTest.freeze(1,true)')
                    canvas.screenshot(path=str(OUT / f'real3d_open_after_{width}.png'))
                    page.locator('#configPreview .gate-preview').evaluate('(h)=>h.__gateTest.freeze(0,true)')
                before = canvas.get_attribute('data-frames'); page.wait_for_timeout(400)
                assert canvas.get_attribute('data-frames') == before
                canvas.screenshot(path=str(OUT / f'real3d_{args.phase}_{kind}_{width}.png'))
                results.append({'type': kind, 'width': width, **canvas.evaluate('(c)=>({...c.dataset})')})
            print(f'GLB {width}: 3 types; finite geometry/matrices at 41 poses; moving nodes 4/1/2; sectional clears ceiling/lintel; DPR <=1.5; static scene stops rendering.')
            print(f'Automation {width}: sliding drive/rack, garage ceiling drive and both swing actuators follow off/on controls.')
            page.locator('#configControls [name=width]').fill('5000');page.locator('#configControls [name=width]').press('Tab')
            page.locator('#configControls [name=height]').fill('2500');page.locator('#configControls [name=height]').press('Tab')
            page.locator('#configControls [name=color][value="8017"]').check()
            state=page.locator('#configPreview .gate-preview').evaluate('''h=>{
              const d=h.__gateTest;let gate=[],fixed=[];d.model.traverse(o=>{let n=o.parent;while(n&&!n.name.startsWith('Moving_'))n=n.parent;
              for(const m of [].concat(o.material||[]))if(m.name.startsWith('RAL 7016'))(n?gate:fixed).push(m.color.getHexString());});return {scale:d.model.scale.toArray(),gate,fixed};}''')
            assert state['scale'][0] == 1.25 and abs(state['scale'][1] - 2500 / 1900) < 1e-9
            height=page.locator('#configPreview .gate-preview').evaluate('h=>{h.__gateTest.freeze(0);return h.__gateTest.inspect().leafHeight;}')
            assert abs(height - 2.5) / 2.5 < .01, height
            print(f'Dimensions {width}: closed gate leaf bbox matches input within 1% for all three types, including swing at 2500 mm.')
            assert state['gate'] and len(set(state['gate'])) == 1 and state['gate'][0] != '383e42'
            assert all(color == '383e42' for color in state['fixed'])
            canvas=loaded(page,'swing')
            page.evaluate('window.loss=document.querySelector("#configPreview canvas").getContext("webgl2").getExtension("WEBGL_lose_context");loss.loseContext()')
            expect(page.locator('#configPreview .gate-fallback')).to_be_visible()
            page.evaluate('loss.restoreContext()')
            expect(page.locator('#configPreview .gate-fallback')).to_be_hidden(timeout=60000)
            print(f'Config {width}: RAL applies only to moving gate; dimensions scale; context loss/restoration restores fallback and model.')
            context.close()
        context=browser.new_context(viewport={'width':390,'height':1850});instrument(context);page=context.new_page();page.goto(BASE+'/#catalog')
        for _ in range(5):
            page.evaluate('location.hash="home"');expect(page.locator('#banner')).to_be_visible()
            for _ in range(2):
                page.evaluate('location.hash="config"');loaded(page,'garage')
                assert page.evaluate('contexts.filter(c=>!c.isContextLost()).length') == 1
                page.evaluate('location.hash="catalog"');expect(page.locator('.gate-canvas')).to_have_count(0)
                assert page.evaluate('contexts.every(c=>c.isContextLost())')
        context.close()
        print('Context lifecycle: five home/config/catalog/config rounds; at most one live context, zero after leaving.')
        context=browser.new_context(viewport={'width':1440,'height':1400});page=context.new_page()
        page.route('**/models/*.glb',lambda route:route.fulfill(status=200,content_type='model/gltf-binary',body=b''))
        page.goto(BASE+'/#config');expect(page.locator('#configPreview .gate-preview')).to_have_attribute('data-fallback','true',timeout=60000)
        expect(page.locator('#configPreview .gate-fallback')).to_be_visible();context.close()
        print('Empty/malformed GLB: SVG fallback remains visible; failed loads do not claim readiness.')
        browser.close()
    print('Console errors:', errors);print('CSP violations:', violations);assert not errors and not violations
    (OUT / f'real3d_{args.phase}_metrics.json').write_text(json.dumps(results, indent=2))


if __name__ == '__main__':
    main()
