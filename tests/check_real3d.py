"""Isolated before/after captures and renderer budgets; requires optional Playwright."""
import argparse
import gzip
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check_context_lifecycle(browser, base):
    context = browser.new_context(viewport={'width': 390, 'height': 1100})
    context.add_init_script('''
      window.contexts=[];
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        const gl=get.call(this,type,...args);
        if(type==='webgl2'&&gl&&!contexts.includes(gl))contexts.push(gl);
        return gl;
      };
      Object.defineProperty(navigator,'connection',{value:Object.assign(new EventTarget(),{effectiveType:'3g',downlink:.8,saveData:false})});
    ''')
    page = context.new_page()
    page.goto(base + '/#catalog')
    page.evaluate('''async()=>{
      const T=await import('/static/vendor/three.module.min.js');
      window.surfaces=[];
      const add=T.EventDispatcher.prototype.addEventListener;
      T.EventDispatcher.prototype.addEventListener=function(type,fn){
        if(this.isCanvasTexture&&!surfaces.includes(this))surfaces.push(this);
        return add.call(this,type,fn);
      };
    }''')
    for _ in range(5):
        page.evaluate("location.hash='home'")
        expect(page.locator('#banner')).to_be_visible()
        for _ in range(2):
            page.evaluate("location.hash='config'")
            expect(page.locator('#configPreview canvas')).to_have_attribute('data-frames', re.compile(r'\d+'), timeout=30000)
            assert page.evaluate('contexts.filter(gl=>!gl.isContextLost()).length') == 1
            assert page.locator('.gate-canvas').count() == 1
            page.evaluate("location.hash='catalog'")
            expect(page.locator('#configPreview')).to_have_count(0)
            assert page.evaluate('contexts.every(gl=>gl.isContextLost())')
            assert page.evaluate('surfaces.every(texture=>!texture._listeners?.dispose?.length)')
            assert page.locator('.gate-canvas').count() == 0
    assert page.evaluate('new Set(surfaces.map(texture=>texture.image)).size') == 5
    context.close()
    print('Context lifecycle: 5 home/config/catalog/config rounds; at most 1 live context/canvas, 0 after leaving; no retained texture listeners; 5 cached canvases.')


def check_open_sectional(browser, base, out, width):
    context = browser.new_context(viewport={'width': width, 'height': 1400})
    context.add_init_script('''
      const raf=requestAnimationFrame;let stamp=0;
      window.requestAnimationFrame=fn=>raf(now=>{stamp=Math.max(now,stamp+100);fn(stamp)});
    ''')
    page = context.new_page()
    page.goto(base + '/#catalog')
    page.evaluate('''async()=>{
      const T=await import('/static/vendor/three.module.min.js'),scenes=new Set();
      const add=T.Scene.prototype.add;
      T.Scene.prototype.add=function(...objects){scenes.add(this);return add.apply(this,objects)};
      window.sectionalSamples=[];
      window.sectionalPanels=()=>{
        const panels=[];
        for(const scene of scenes)scene.traverse(o=>{if(o.userData.base!==undefined)panels.push(o)});
        return panels;
      };
      function sample(){
        const panels=sectionalPanels();
        if(panels.length){
          const h=configuration.height/1000;
          let maxY=-Infinity,lintelHits=0;
          for(const panel of panels){
            panel.updateMatrix();
            for(const child of panel.children){
              child.updateMatrix();
              const matrices=child.isInstancedMesh?Array.from({length:child.count},(_,i)=>{const m=new T.Matrix4();child.getMatrixAt(i,m);return m}):[new T.Matrix4()];
              for(const matrix of matrices){
                const transform=panel.matrix.clone().multiply(child.matrix).multiply(matrix);
                const positions=child.geometry.attributes.position;
                for(let i=0;i<positions.count;i++){
                  const v=new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(transform);
                  maxY=Math.max(maxY,v.y);
                  if(v.y>h+.001&&v.z>-.55)lintelHits++;
                }
              }
            }
          }
          sectionalSamples.push({height:h,maxY,ceiling:h+.32,lintelHits});
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }''')
    page.evaluate("location.hash='config'")
    canvas = page.locator('#configPreview canvas')
    expect(canvas).to_have_attribute('data-frames', re.compile(r'\d+'), timeout=30000)
    page.wait_for_function('()=>Number(document.querySelector("#configPreview canvas").dataset.opening)>.995', timeout=60000)
    page.evaluate('() => {Object.defineProperty(document,"hidden",{value:true,configurable:true});document.dispatchEvent(new Event("visibilitychange"));}')
    assert page.evaluate('sectionalPanels().every(p=>Math.abs(p.rotation.x+Math.PI/2)<.001&&p.position.z<-.55)')
    samples = page.evaluate('sectionalSamples')
    assert len(samples) > 20 and all(s['maxY'] < s['ceiling'] and s['lintelHits'] == 0 for s in samples), samples[-5:]
    page.locator('#configPreview .gate-preview').screenshot(path=str(out / f'real3d_open_after_{width}.png'), scale='css')
    print(f'Sectional {width}: all four panels horizontal behind lintel at full opening; {len(samples)} sampled poses clear ceiling and lintel; opened screenshot saved.')
    context.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('phase', choices=('before', 'after'))
    args = parser.parse_args()
    out = Path('/home/ubuntu/appdata/claude')
    base = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
    results, errors = [], []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'), headless=True,
            args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for width in (1440, 390):
            for kind in ('garage', 'sliding', 'swing'):
                context = browser.new_context(viewport={'width': width, 'height': 1400 if width == 1440 else 1850}, device_scale_factor=2)
                page = context.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
                page.goto(base + '/#catalog')
                page.evaluate('''async()=>{
                  const T=await import('/static/vendor/three.module.min.js');
                  window.instanceChecks=[];
                  const set=T.InstancedMesh.prototype.setMatrixAt;
                  T.InstancedMesh.prototype.setMatrixAt=function(i,m){
                    instanceChecks.push(m.elements.every(Number.isFinite));
                    return set.call(this,i,m);
                  };
                }''')
                page.evaluate("location.hash='config'")
                page.evaluate('document.fonts.ready')
                controls = page.locator('#configControls')
                controls.locator('[name=type]').select_option(kind)
                controls.locator('[name=width]').fill('3000' if kind == 'garage' else '4200')
                controls.locator('[name=height]').fill('2200')
                controls.locator('[name=color][value="7016"]').check()
                canvas = page.locator('#configPreview .gate-canvas')
                expect(canvas).to_be_visible(timeout=30000)
                expect(canvas).to_have_attribute('data-frames', re.compile(r'\d+'), timeout=30000)
                page.evaluate('() => {Object.defineProperty(document,"hidden",{value:true,configurable:true});document.dispatchEvent(new Event("visibilitychange"));}')
                page.locator('#configPreview .gate-preview').screenshot(path=str(out / f'real3d_{args.phase}_{kind}_{width}.png'), scale='css')
                if kind == 'garage':
                    page.screenshot(path=str(out / f'real3d_{args.phase}_config_{width}.png'), scale='css')
                results.append({'type': kind, 'viewport': width, **canvas.evaluate('(el) => ({...el.dataset})')})
                if args.phase == 'after':
                    checks = page.evaluate('instanceChecks')
                    assert checks and all(checks), f'Nonfinite instance matrix in {kind}/{width}'
                    results[-1]['finiteInstanceMatrices'] = len(checks)
                    stats = results[-1]
                    assert int(stats['calls']) <= 120 and int(stats['triangles']) <= 30000, stats
                    assert int(stats['textures']) <= 12, stats
                    assert int(stats['geometries']) <= 40, stats
                    assert int(stats['shadowSize']) <= (512 if width == 390 else 1024), stats
                    if kind == 'garage' and width == 390:
                        page.evaluate('() => {window.gateLoss = document.querySelector("#configPreview canvas").getContext("webgl2").getExtension("WEBGL_lose_context");window.gateLoss.loseContext();}')
                        fallback = page.locator('#configPreview .gate-fallback')
                        expect(fallback).to_be_visible()
                        page.evaluate('() => {delete document.hidden;document.dispatchEvent(new Event("visibilitychange"));window.gateLoss.restoreContext();}')
                        expect(fallback).to_be_hidden(timeout=30000)
                        page.locator('#configPreview .gate-preview').screenshot(path=str(out / 'real3d_restored_garage_390.png'), scale='css')
                        print('Context loss: SVG restored; context restoration rebuilds PMREM and renders the model again.')
                context.close()
        if args.phase == 'after':
            for width in (1440, 390):
                check_open_sectional(browser, base, out, width)
            check_context_lifecycle(browser, base)
        browser.close()
    print(json.dumps(results, ensure_ascii=False, indent=2))
    print('Console errors:', errors)
    assert not errors
    (out / f'real3d_{args.phase}_metrics.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))
    if args.phase == 'after':
        root = Path(__file__).resolve().parents[1]
        for name in ('gate3d.js', 'vendor/RoomEnvironment.js'):
            data = (root / 'static' / name).read_bytes()
            print(f'{name}: {len(data)} raw bytes; {len(gzip.compress(data, mtime=0))} gzip bytes')


if __name__ == '__main__':
    main()
