"""Critical-map readiness, resource reuse, depth separation and motion quality."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from check_real3d import BASE, ROOT

OUT = Path(os.environ.get('GARAGE_CAPTURE_DIR', '/home/ubuntu/appdata/garage3d-v2/texture-lag'))
OUT.mkdir(parents=True, exist_ok=True)
SOURCE = (ROOT / 'static/gate3d.js').read_text().replace('  update(initial);', '''
  let shadowPasses=0, nextHandle=0, gpuAllocations=0;
  const handles=new WeakMap(), shadowRender=renderer.shadowMap.render;
  const gl=renderer.getContext(),createTexture=gl.createTexture;
  gl.createTexture=function(...args){gpuAllocations++;return createTexture.apply(this,args);};
  renderer.shadowMap.render=function(...args){
    if(this.autoUpdate || this.needsUpdate)shadowPasses++;
    return shadowRender.apply(this,args);
  };
  host.__textureTest={
    ready(){return loaded&&!warming;},
    visible(){return visible;},
    configure(value){paused=true;manual=null;update({...config,...value,paused:true});
      pose(.35);target.copy(aimTarget);direction.copy(aimDirection);render();},
    draw(angle=0,active=false,distance=1){yaw=targetYaw=angle;direction.copy(aimDirection).multiplyScalar(distance);render(active);},
    budget(ms,count){for(let i=0;i<count;i++)pipeline.observeFrame(ms);render();},
    recoverAcrossCycles(){
      cancelAnimationFrame(frame);clearTimeout(hold);frame=hold=0;
      const raf=window.requestAnimationFrame,timer=window.setTimeout;
      const renderFrame=pipeline.render,observe=pipeline.observeFrame;
      let queued,idle,now=1000,holds=0,maxSample=0;
      pipeline.interact(false);
      const initial=renderer.getPixelRatio();
      for(let i=0;i<6;i++)pipeline.observeFrame(80);
      const reduced=renderer.getPixelRatio();
      try{
        window.requestAnimationFrame=callback=>{queued=callback;return 0;};
        window.setTimeout=(callback,delay)=>{idle={callback,delay};return 0;};
        pipeline.render=()=>{};
        pipeline.observeFrame=ms=>{maxSample=Math.max(maxSample,ms);observe.call(pipeline,ms);};
        paused=false;manual=null;elapsed=last=drawn=0;
        yaw=targetYaw=pitch=targetPitch=0;target.copy(aimTarget);direction.copy(aimDirection);
        if(!automatic())throw Error('Expected automatic hero');
        schedule();
        for(let i=0;i<480;i++){
          if(idle){const wait=idle;idle=null;now+=wait.delay;holds++;wait.callback();}
          if(!queued)throw Error('Automatic cycle stopped');
          const next=queued;queued=null;now+=34;next(now);
        }
        return {initial,reduced,recovered:renderer.getPixelRatio(),holds,maxSample};
      }finally{
        window.requestAnimationFrame=raf;window.setTimeout=timer;
        pipeline.render=renderFrame;pipeline.observeFrame=observe;
        paused=true;frame=hold=last=0;
      }
    },
    stats(){const textures=Object.values(maps).map(t=>{const gpu=renderer.properties.get(t).__webglTexture;
      if(gpu&&!handles.has(gpu))handles.set(gpu,++nextHandle);
      return [t.uuid,t.version,handles.get(gpu)];});
      return {textures,materials:[...doorMaterials.values()].filter(m=>m.isMaterial).map(m=>m.uuid),
        memory:{...renderer.info.memory},programs:renderer.info.programs.map(p=>p.id),
        gpuAllocations,shadowPasses,quality:pipeline.quality,dpr:renderer.getPixelRatio(),near:camera.near,far:camera.far};},
    coplanar(){
      const faces=[],overlaps=[];
      model.updateMatrixWorld(true);
      model.traverse(o=>{
        if(!o.isMesh)return;
        const category=o.name==='WorldUV plaster infill'?'infill':o.name.startsWith('Frame ')?'frame':
          /Jamb reveal|Lintel reveal/.test(o.name)?'reveal':o.name==='Limestone infill plinth'?'plinth':
          o.material?.name==='FacadePlaster'?'wall':o.material?.name==='Limestone plinth'?'stone':null;
        if(!category)return;
        const p=o.geometry.attributes.position,index=o.geometry.index;
        for(let i=0;i<(index?index.count:p.count);i+=3){
          const v=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,index?index.getX(i+j):i+j).applyMatrix4(o.matrixWorld));
          const n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize();
          const axis=[n.x,n.y,n.z].findIndex(x=>Math.abs(x)>.999999);
          if(axis<0)continue;
          const bounds=new THREE.Box3().setFromPoints(v);
          if(axis===1&&n.y<0&&bounds.max.y<.0001)continue;
          faces.push({o,category,v,axis,sign:Math.sign(n.getComponent(axis)),plane:v[0].getComponent(axis),bounds});
        }
      });
      for(let i=0;i<faces.length;i++)for(let j=i+1;j<faces.length;j++){
        const a=faces[i],b=faces[j];
        if(a.axis!==b.axis||a.sign!==b.sign||Math.abs(a.plane-b.plane)>.00001)continue;
        const axes=[0,1,2].filter(x=>x!==a.axis);
        if(axes.every(x=>Math.min(a.bounds.max.getComponent(x),b.bounds.max.getComponent(x))-
          Math.max(a.bounds.min.getComponent(x),b.bounds.min.getComponent(x))>.0001)){
          const clipper=b.v.map(p=>axes.map(x=>p.getComponent(x)));
          let poly=a.v.map(p=>axes.map(x=>p.getComponent(x)));
          const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
          const sign=Math.sign(cross(...clipper));
          for(let k=0;k<3&&poly.length;k++){
            const left=clipper[k],right=clipper[(k+1)%3],next=[];
            for(let n=0;n<poly.length;n++){
              const p=poly[n],q=poly[(n+1)%poly.length],dp=sign*cross(left,right,p),dq=sign*cross(left,right,q);
              if(dp>=0)next.push(p);
              if((dp>=0)!==(dq>=0))next.push(p.map((x,j)=>x+(q[j]-x)*dp/(dp-dq)));
            }poly=next;
          }
          const area=Math.abs(poly.reduce((sum,p,k)=>{const q=poly[(k+1)%poly.length];return sum+p[0]*q[1]-p[1]*q[0];},0))/2;
          if(area>1e-6)overlaps.push([a.o.name,b.o.name,a.axis,a.plane,area]);
        }
      }
      return overlaps;
    }
  };update(initial);''')


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/home/ubuntu/.local/bin/google-chrome', args=[
        '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1200})
    context.route('**/gate3d.js', lambda r: r.fulfill(body=SOURCE, content_type='text/javascript'))
    context.add_init_script('window.csp=[];document.addEventListener("securitypolicyviolation",e=>window.csp.push(e.violatedDirective))')
    errors, requests, pending = [], [], []
    context.route('**/models/powder_roughness.jpg', lambda r: pending.append(r))
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url) if '/models/' in r.url else None)
    page.goto(BASE + '/#config')
    geometry_cases = page.evaluate('''async()=>{
      const T=await import('/static/vendor/three.module.min.js');
      const {mergeGeometries}=await import('/static/vendor/BufferGeometryUtils.js');
      const {removeCoplanarFaces:clean}=await import('/static/services/garage-geometry.js');
      const quad=(x,size=2,z=0)=>{const g=new T.PlaneGeometry(size,size).toNonIndexed();g.translate(x,0,z);g.setAttribute('uv1',g.attributes.uv.clone());return g;};
      const area=g=>{const p=g.attributes.position;let sum=0;for(let i=0;i<p.count;i+=3){const v=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,i+j));sum+=v[1].sub(v[0]).cross(v[2].sub(v[0])).length()/2;}return sum;};
      const nested=clean(mergeGeometries([quad(0),quad(0,1)]));
      const partial=clean(mergeGeometries([quad(0),quad(1)]));
      const separate=mergeGeometries([quad(0),quad(0,2,.01)]),empty=new T.BufferGeometry();
      let malformed=false;try{clean(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,1],2)));}catch{malformed=true;}
      const result={nested:area(nested),partial:area(partial),separate:area(clean(separate)),uv:nested.attributes.uv1.count===nested.attributes.position.count,empty:clean(empty)===empty,malformed};
      [nested,partial,separate,empty].forEach(g=>g.dispose());return result;
    }''')
    assert geometry_cases == dict(nested=4,partial=6,separate=8,uv=True,empty=True,malformed=True),geometry_cases
    host = page.locator('#configPreview .gate-preview')
    canvas = host.locator('canvas')
    canvas.scroll_into_view_if_needed()
    for _ in range(200):
        if pending: break
        page.wait_for_timeout(50)
    assert pending, 'Critical texture was not requested'
    assert host.get_attribute('aria-busy') == 'true'
    assert not canvas.get_attribute('data-model')
    assert canvas.evaluate('c=>getComputedStyle(c).opacity') == '0'
    expect(host.locator('.gate-fallback')).to_be_visible()
    host.screenshot(path=str(OUT / 'texture_loading.png'))
    host.evaluate('h=>h.style.transform="translateY(200vh)"')
    page.wait_for_function('()=>!document.querySelector("#configPreview .gate-preview").__textureTest.visible()')
    pending.pop().continue_()
    page.wait_for_function('()=>document.querySelector("#configPreview .gate-preview").__textureTest.ready()',timeout=120000)
    hidden_programs=host.evaluate('h=>h.__textureTest.stats().programs')
    host.evaluate('h=>h.style.transform=""')
    canvas.scroll_into_view_if_needed()
    expect(canvas).to_have_attribute('data-model', 'garage', timeout=120000)
    host.evaluate('h=>h.__textureTest.configure({})')
    stats = lambda: host.evaluate('h=>h.__textureTest.stats()')
    before = stats()
    assert before['programs'] == hidden_programs
    assert all(t[2] is not None for t in before['textures']), before
    assert before['near'] >= .2 and before['far'] <= 50
    request_count = len(requests)
    for _ in range(3):
        for value in [dict(color='#285273'), dict(width=2000,height=1800),
                      dict(width=6000,height=3500,finish='oak'), dict(automation=False),
                      dict(width=3000,height=2200,finish='paint',color='#383e42',automation=True)]:
            host.evaluate('(h,v)=>h.__textureTest.configure(v)', value)
            current = stats()
            assert current['materials'] == before['materials'], current
            assert current['textures'] == before['textures'], current
            assert current['memory']['textures'] == before['memory']['textures'], current
            assert current['programs'] == before['programs'], current
            assert current['gpuAllocations'] == before['gpuAllocations'], current
            overlaps=host.evaluate('h=>h.__textureTest.coplanar()')
            assert overlaps == [],overlaps
    assert len(requests) == request_count, requests[request_count:]
    assert stats()['memory'] == before['memory']
    orbit_shadow_passes=stats()['shadowPasses']
    snapshots = []
    for distance in (.85,1,1.3):
        for angle in (-.5,-.498,0,.002,.5,.502):
            host.evaluate('(h,v)=>h.__textureTest.draw(v[0],true,v[1])', [angle,distance])
            current = stats()
            assert current['quality'] == 'light'
            assert current['shadowPasses'] == orbit_shadow_passes
            name = f'texture_orbit_{distance}_{angle}.png'
            canvas.screenshot(path=str(OUT / name))
            snapshots.append(name)
    host.evaluate('h=>h.__textureTest.draw(0,false)')
    assert stats()['quality'] == 'ambient-occlusion'
    host.evaluate('h=>h.__textureTest.budget(80,6)')
    reduced = stats()['dpr']
    assert .75 <= reduced < before['dpr']
    host.evaluate('h=>h.__textureTest.budget(30,240)')
    assert reduced < stats()['dpr'] <= 1.5
    assert stats()['textures'] == before['textures']
    assert page.evaluate('window.csp') == []
    context.close()
    hero_context=browser.new_context(viewport={'width':1440,'height':1100})
    hero_context.route('**/gate3d.js',lambda r:r.fulfill(body=SOURCE,content_type='text/javascript'))
    hero=hero_context.new_page()
    hero.on('pageerror',lambda e:errors.append(str(e)))
    hero.goto(BASE)
    hero.evaluate('async()=>{const h=await import("/static/components/hero.js");h.stopBanner();}')
    hero_host=hero.locator('.slide.on .hero-film')
    expect(hero_host.locator('canvas')).to_have_attribute('data-model','garage',timeout=120000)
    recovery=hero_host.evaluate('h=>h.__textureTest.recoverAcrossCycles()')
    print('Hero auto-cycle recovery:',recovery,flush=True)
    assert recovery['holds']>=4 and recovery['reduced']<recovery['initial'],recovery
    assert recovery['recovered']==recovery['initial'] and recovery['maxSample']<50,recovery
    hero_context.close()
    failed = browser.new_context(viewport={'width':1440,'height':1000})
    failed.route('**/models/powder_roughness.jpg',lambda r:r.fulfill(body=b'broken texture',content_type='image/jpeg'))
    broken = failed.new_page()
    broken.on('pageerror',lambda e:errors.append(str(e)))
    broken.goto(BASE+'/#config')
    fallback=broken.locator('#configPreview .gate-preview')
    fallback.scroll_into_view_if_needed()
    expect(fallback).to_have_attribute('data-fallback','true',timeout=90000)
    expect(fallback.locator('.gate-fallback')).to_be_visible()
    assert fallback.locator('canvas').evaluate('c=>getComputedStyle(c).opacity')=='0'
    assert not errors,errors
    failed.close()
    browser.close()
    (OUT/'texture_stability.json').write_text(json.dumps({'before':before,'after':current,'snapshots':snapshots},indent=2))
    print('Textures: delayed critical image keeps SVG visible; malformed image retains fallback; all maps uploaded before reveal.')
    print('Reuse: 15 real update() calls; identical material/texture/GPU handles and program IDs; stable memory; zero GPU texture allocations or image requests.')
    print('Depth: no above-ground same-facing coplanar wall/infill/frame/reveal/plinth faces at 2000/3000/6000 mm; near=.25, far=45.')
    print('Motion: AO bypassed for orbit, restored on idle; zero orbit shadow updates; adaptive DPR reduction/recovery passed.')
    print('Console errors:',errors)
    print('CSP violations: []')
