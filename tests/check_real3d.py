"""Fixed architecture, sectional kinematics, coverage, quality and lifecycle audit."""
import argparse
import json
import math
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.getenv('GARAGE_CAPTURE_DIR', '/home/ubuntu/appdata/garage3d-v2'))
BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
SOURCE = (ROOT / 'static/gate3d.js').read_text().replace('  update(initial);', '''
  host.__gateTest = { renderer, requestOpening:setOpening, get model(){return model;},
    camera(){return {difference:target.distanceTo(aimTarget)+direction.distanceTo(aimDirection)};},
    shadow(){const b=new THREE.Box3().setFromObject(building),a=[];
      for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,b.max.y])for(const z of[b.min.z,b.max.z])
        a.push(new THREE.Vector3(x,y,z).project(light.shadow.camera).toArray());return a;},
    animate(){paused=false;manual=null;schedule();},
    freeze(p,draw=false){paused=true;manual=null;pose(p);target.copy(aimTarget);direction.copy(aimDirection);if(draw)render();},
    inspect(){model.updateMatrixWorld(true);let finite=true,parts=[],leaf=new THREE.Box3(),solids=[];
      model.traverse(o=>{finite&&=o.matrixWorld.elements.every(Number.isFinite);
        if(o.geometry){const a=o.geometry.attributes.position;for(let i=0;i<a.array.length;i++)finite&&=Number.isFinite(a.array[i]);}
        if(o.name.startsWith('Moving_')){const b=new THREE.Box3().setFromObject(o);parts.push({name:o.name,min:b.min.toArray(),max:b.max.toArray()});}
        if(o.name.startsWith('GateGeometry_'))leaf.union(new THREE.Box3().setFromObject(o));
        let n=o.parent;while(n&&!n.name.startsWith('Moving_'))n=n.parent;
        if(n&&o.isMesh){const b=new THREE.Box3().setFromObject(o);solids.push({name:o.name,min:b.min.toArray(),max:b.max.toArray()});}
      });const b=new THREE.Box3().setFromObject(building);
      return {finite,parts,solids,scale:building.scale.toArray(),building:[b.min.toArray(),b.max.toArray()],
        leaf:[leaf.min.toArray(),leaf.max.toArray()],leafHeight:leaf.getSize(new THREE.Vector3()).y,
        leafWidth:leaf.getSize(new THREE.Vector3()).x};}
  };
  update(initial);''')


def instrument(context):
    context.route('**/gate3d.js', lambda route: route.fulfill(status=200, content_type='text/javascript', body=SOURCE))
    context.add_init_script('''window.contexts=[];const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){const gl=get.call(this,type,...args);
      if(type==='webgl2'&&gl&&!contexts.includes(gl))contexts.push(gl);return gl;};''')


def loaded(page):
    canvas = page.locator('#configPreview canvas')
    canvas.scroll_into_view_if_needed()
    expect(canvas).to_have_attribute('data-model', 'garage', timeout=60000)
    return canvas


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('phase', choices=('before', 'after'))
    args = parser.parse_args()
    errors, violations, results = [], [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'),
            args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        reference_building = None
        for viewport in (1440, 390):
            context = browser.new_context(viewport={'width': viewport, 'height': 1850}, device_scale_factor=3)
            instrument(context)
            page = context.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.expose_function('reportCSP', lambda value: violations.append(value))
            page.add_init_script('document.addEventListener("securitypolicyviolation",e=>reportCSP(e.violatedDirective))')
            page.goto(BASE + '/#config')
            canvas = loaded(page)
            baked = page.locator('#configPreview .gate-preview').evaluate('''h=>{
              let items=[];h.__gateTest.model.traverse(o=>{
                if(o.isMesh&&o.userData.lightingZone&&o.geometry.attributes.uv1)for(const m of [].concat(o.material||[]))
                  items.push({zone:o.userData.lightingZone,light:!!m.lightMap,ao:!!m.aoMap,
                    channel:m.lightMap?.channel,flip:m.lightMap?.flipY});});return items;}''')
            assert len(baked) >= 10 and {x['zone'] for x in baked} == {'exterior', 'interior'}, baked
            assert all(x['light'] and x['ao'] and x['channel'] == 1 and not x['flip'] for x in baked)
            corners = page.locator('#configPreview .gate-preview').evaluate('h=>h.__gateTest.shadow()')
            assert len(corners) == 8 and all(abs(v) <= 1.001 for p in corners for v in p), corners
            infill = page.locator('#configPreview .gate-preview').evaluate('''h=>{
              const wall=h.__gateTest.model.getObjectByName('WorldUV plaster infill');
              return {light:!!wall.material.lightMap,ao:!!wall.material.aoMap,uv:!!wall.geometry.attributes.uv1};}''')
            assert all(infill.values()), infill
            print(f'Shadows {viewport}: all 8 building bbox corners inside sun frustum; infill uses matching projected irradiance/AO.')
            expect(page.locator('#configControls [name=type]')).to_have_count(0)
            host = page.locator('#configPreview .gate-preview')
            for width, height in ((2000, 1800), (2500, 2000), (4000, 2500), (6000, 3500)):
                for key, value in (('width', width), ('height', height)):
                    control = page.locator(f'#configControls [name={key}]')
                    control.fill(str(value))
                    control.press('Tab')
                samples = host.evaluate('''h=>{
                  let samples=[];for(let i=0;i<=100;i++){h.__gateTest.freeze(i/100);samples.push(h.__gateTest.inspect());}
                  h.__gateTest.freeze(0,true);return samples;
                }''')
                closed = samples[0]
                if reference_building is None:
                    reference_building = closed['building']
                assert all(s['building'] == reference_building and s['scale'] == [1, 1, 1] for s in samples)
                assert all(s['finite'] and len(s['parts']) == math.ceil(height / 610) for s in samples)
                assert abs(closed['leafHeight'] - height / 1000) / (height / 1000) < .01, closed
                assert abs(closed['leafWidth'] - width / 1000) / (width / 1000) < .01, closed
                lo, hi = closed['leaf']
                gaps = [lo[0] + width / 2000, width / 2000 - hi[0], lo[1], height / 1000 - hi[1]]
                assert max(gaps) <= .005, gaps
                for sample in samples:
                    for part in sample['parts']:
                        assert part['min'][1] >= -.005 and part['max'][1] < 4.15 - .005, part
                        assert part['min'][2] > -7.7, part
                    for solid in sample['solids']:
                        # Facade back is -.34; metal reveal ends at -.415.
                        assert not (solid['max'][1] > height / 1000 + .002 and solid['max'][2] > -.415), solid
                results.append({'viewport': viewport, 'width': width, 'height': height,
                    'leaf': closed['leaf'], 'building': closed['building'], 'max_gap_m': max(gaps)})
            for enabled in (False, True):
                page.locator('#configControls [name=automation]').set_checked(enabled)
                drives = host.evaluate('''h=>{const a=[];h.__gateTest.model.traverse(o=>{
                  if(o.name==='Automation_CeilingDrive')a.push(o.visible);});return a;}''')
                assert drives == [enabled]
            page.locator('#configControls label:has([name=color][value="8017"])').click()
            state = host.evaluate('''h=>{let coats=[];h.__gateTest.model.traverse(o=>{
              if(o.material?.name==='GatePowderCoat')coats.push(o.material.color.getHexString());
              });return {coats,building:h.__gateTest.inspect().building};}''')
            assert state['coats'] and set(state['coats']) == {'5a4234'}, state
            assert state['building'] == reference_building
            page.locator('#configControls label:has([name=color][value="wood"])').click()
            assert host.evaluate('''h=>{let oak=false;h.__gateTest.model.traverse(o=>{
              if(o.material?.name==='GatePowderCoat')oak ||= !!o.material.map;});return oak;}''')
            host.evaluate('h=>h.__gateTest.freeze(0,true)')
            before = canvas.get_attribute('data-frames')
            page.wait_for_timeout(450)
            assert canvas.get_attribute('data-frames') == before
            assert canvas.evaluate('c=>c.parentElement.__gateTest.renderer.getPixelRatio()') <= 1.5
            expect(canvas).to_have_attribute('data-quality', 'light' if viewport == 390 else 'ambient-occlusion')
            control = page.locator('#configControls [name=width]')
            control.fill('3000')
            assert host.evaluate('h=>h.__gateTest.camera().difference') > .01
            canvas.scroll_into_view_if_needed()
            page.wait_for_function('()=>document.querySelector("#configPreview .gate-preview").__gateTest.camera().difference<.002', timeout=30000)
            host.evaluate('h=>h.__gateTest.animate()')
            page.set_viewport_size({'width': viewport, 'height': 800})
            page.locator('footer').scroll_into_view_if_needed()
            page.wait_for_timeout(200)
            before = canvas.get_attribute('data-frames')
            page.wait_for_timeout(400)
            assert canvas.get_attribute('data-frames') == before
            canvas.scroll_into_view_if_needed()
            host.evaluate('h=>h.__gateTest.freeze(0,true)')
            for value in ('NaN', 'Infinity'):
                assert host.evaluate('''(h,v)=>{try{h.__gateTest.requestOpening(Number(v));return false;}catch{return true;}}''', value)
            page.evaluate('window.loss=document.querySelector("#configPreview canvas").getContext("webgl2").getExtension("WEBGL_lose_context");loss.loseContext()')
            expect(page.locator('#configPreview .gate-fallback')).to_be_visible()
            page.evaluate('loss.restoreContext()')
            expect(page.locator('#configPreview .gate-fallback')).to_be_hidden(timeout=60000)
            print(f'GLB {viewport}: 4 sizes; leaf width/height within 1%; building bbox IDENTICAL; coverage gaps <=5 mm; 101 poses clear floor, ceiling, lintel and back wall.')
            print(f'Rendering {viewport}: RAL/oak and automation; DPR <=1.5; desktop AO/mobile light; static scene stops; context restoration passed.')
            print(f'Cycles {viewport}: exterior/interior irradiance and AO bound to UV1, including mobile without SSAO.')
            context.close()
        context = browser.new_context(viewport={'width': 390, 'height': 1850})
        instrument(context)
        page = context.new_page()
        page.goto(BASE + '/#catalog')
        for _ in range(5):
            page.evaluate('location.hash="home"')
            expect(page.locator('#banner')).to_be_visible()
            for _ in range(2):
                page.evaluate('location.hash="config"')
                loaded(page)
                assert page.evaluate('contexts.filter(c=>!c.isContextLost()).length') == 1
                page.evaluate('location.hash="catalog"')
                expect(page.locator('.gate-canvas')).to_have_count(0)
                assert page.evaluate('contexts.every(c=>c.isContextLost())')
        context.close()
        print('Context lifecycle: five home/config/catalog/config rounds; at most one live context, zero after leaving.')
        for body in (b'', b'not a glTF'):
            context = browser.new_context(viewport={'width': 1440, 'height': 1400})
            page = context.new_page()
            page.route('**/models/*.glb', lambda route: route.fulfill(status=200, content_type='model/gltf-binary', body=body))
            page.goto(BASE + '/#config')
            expect(page.locator('#configPreview .gate-preview')).to_have_attribute('data-fallback', 'true', timeout=60000)
            expect(page.locator('#configPreview .gate-fallback')).to_be_visible()
            context.close()
        print('Empty/malformed GLB: SVG fallback remains visible; failed loads do not claim readiness.')
        for filename in ('oak_color.jpg', 'garage_exterior_irradiance.jpg'):
            context = browser.new_context(viewport={'width': 390, 'height': 1400})
            page = context.new_page()
            page.route('**/models/' + filename, lambda route: route.fulfill(status=200, content_type='image/jpeg', body=b'invalid image'))
            page.goto(BASE + '/#config')
            expect(page.locator('#configPreview .gate-preview')).to_have_attribute('data-fallback', 'true', timeout=60000)
            expect(page.locator('#configPreview .gate-fallback')).to_be_visible()
            expect(page.locator('#configPreview .gate-preview.is-3d')).to_have_count(0)
            context.close()
        print('Malformed surface/lightmap textures: SVG fallback remains visible; partial texture loads are released.')
        context = browser.new_context(viewport={'width': 390, 'height': 1400})
        page = context.new_page()
        broken = (ROOT / 'static/services/garage-rendering.js').read_text().replace(
            'const environment = generator.fromCubemap(cube.texture);',
            "const environment = (()=>{throw new Error('reflection failure')})();").replace(
            'cube.dispose();', "cube.dispose();document.documentElement.dataset.probeDisposed='true';")
        page.route('**/services/garage-rendering.js', lambda route: route.fulfill(body=broken, content_type='text/javascript'))
        page.goto(BASE + '/#config')
        expect(page.locator('#configPreview .gate-preview')).to_have_attribute('data-fallback', 'true', timeout=60000)
        expect(page.locator('#configPreview .gate-fallback')).to_be_visible()
        expect(page.locator('html')).to_have_attribute('data-probe-disposed', 'true')
        context.close()
        print('Reflection failure: SVG fallback remains visible; temporary probe targets are disposed in finally.')
        browser.close()
    print('Console errors:', errors)
    print('CSP violations:', violations)
    assert not errors and not violations
    (OUT / f'real3d_{args.phase}_metrics.json').write_text(json.dumps(results, indent=2))


if __name__ == '__main__':
    main()
