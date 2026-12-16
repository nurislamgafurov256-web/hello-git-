"""Capture real closing frames and bound adjacent lower-scene luminance changes."""
import argparse
import base64
import html
import json
import os
import subprocess
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.getenv('LIGHTING_OUT', '/home/ubuntu/appdata/garage-lighting-continuity'))
BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8095')
INSTRUMENT = '''
  host.__lightingTest = {
    capture(spike=false,full=false,hoverDuring=false) {
      cancelAnimationFrame(frame);clearTimeout(hold);frame=hold=0;
      paused=true;manual=null;manualActive=false;
      yaw=targetYaw=pitch=targetPitch=0;target.copy(aimTarget);direction.copy(aimDirection);
      pipeline.interact(false);
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
      renderer.setSize(host.clientWidth,host.clientHeight,false);
      pipeline.size(host.clientWidth,host.clientHeight);
      pose(1);render(false);
      const rows=[], pictures=[], hoverEvents=[];
      const original=pipeline.render, shadowRender=renderer.shadowMap.render;
      let shadowCount=0, index=-1;
      renderer.shadowMap.render=function(...args){
        if(this.enabled&&(this.autoUpdate||this.needsUpdate))shadowCount++;
        return shadowRender.apply(this,args);
      };
      function sample() {
        const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        const x=Math.floor(w*.1),y=Math.floor(h*.03),rw=Math.floor(w*.8),rh=Math.floor(h*.1);
        const pixels=new Uint8Array(rw*rh*4);
        gl.readPixels(x,y,rw,rh,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let sum=0;
        for(let i=0;i<pixels.length;i+=4)sum+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
        rows.push({frame:index,opening,mean:sum/(rw*rh),quality:pipeline.quality,dpr:renderer.getPixelRatio(),shadows:shadowCount,
          calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
        if(full||index<2||index%8===0||opening<.09)pictures.push({frame:index,opening,png:canvas.toDataURL('image/png')});
      }
      pipeline.render=function(){original.call(pipeline);sample();};
      try {
        render(false);
        paused=false;manual=0;manualActive=true;
        let now=1000;last=drawn=now;
        for(index=0;index<90;index++){
          now+=spike&&index<6?80:34;
          tick(now);cancelAnimationFrame(frame);clearTimeout(hold);frame=hold=0;
          if(hoverDuring&&(index===20||index===22)){
            const beforeDpr=renderer.getPixelRatio();
            const beforeHover=canvas.toDataURL('image/png');
            if(index===20){
              const r=canvas.getBoundingClientRect();
              const points=door.sections.flatMap(s=>[-.3,0,.3].map(x=>{
                const p=s.localToWorld(new THREE.Vector3(x*door.width,0,0)).project(camera);
                return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};
              }));
              const leaf=points.find(p=>overDoor(p.x,p.y));
              if(!leaf)throw new Error('No visible moving leaf for hover regression');
              canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:leaf.x,clientY:leaf.y,pointerId:71,isPrimary:true}));
            } else canvas.dispatchEvent(new PointerEvent('pointerleave',{pointerId:71,isPrimary:true}));
            hoverEvents.push({kind:index===20?'enter':'leave',opening,beforeDpr,afterDpr:renderer.getPixelRatio(),hovered,visualUnchanged:beforeHover===canvas.toDataURL('image/png')});
          }
          if(opening===0)break;
        }
        paused=true;manual=null;render(false);
        return {rows,pictures,hoverEvents};
      } finally {
        pipeline.render=original;renderer.shadowMap.render=shadowRender;
        paused=true;manual=null;manualActive=false;frame=hold=last=drawn=0;
      }
    }
  };
  update(initial);'''


def graph(page, before, after, dest):
    colors = ['#df5a50','#1672c4']
    plots = []
    for row,case in enumerate(['normal','spike']):
        traces = [data[case]['rows'] for data in [before,after] if data]
        lo = min(r['mean'] for t in traces for r in t)-1
        hi = max(r['mean'] for t in traces for r in t)+1
        y0 = 60+row*250
        plots.append(f'<text x="70" y="{y0-18}">{case}: mean lower-scene luminance (0–255)</text>')
        for idx,trace in enumerate(traces):
            points = ' '.join(f'{70+i/(len(trace)-1)*1000:.1f},{y0+190-(r["mean"]-lo)/(hi-lo)*180:.1f}' for i,r in enumerate(trace))
            plots.append(f'<polyline points="{points}" fill="none" stroke="{colors[idx]}" stroke-width="2"/>')
        plots.append(f'<text x="12" y="{y0+10}">{hi:.1f}</text><text x="12" y="{y0+190}">{lo:.1f}</text>')
    page.set_content('<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="590" style="background:white;font:15px sans-serif">'+''.join(plots)+'<text x="70" y="570" fill="#df5a50">BEFORE</text><text x="220" y="570" fill="#1672c4">AFTER</text><text x="500" y="570">open → closing → closed (actual tick/render path)</text></svg>')
    page.locator('svg').screenshot(path=str(dest))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage', choices=['before','after'], nargs='?', default='after')
    args = parser.parse_args()
    source = (ROOT/'static/gate3d.js').read_text()
    if args.stage=='before':
        source = subprocess.check_output(['git','show','origin/main:static/gate3d.js'],cwd=ROOT,text=True)
    source = source.replace('  update(initial);',INSTRUMENT)
    OUT.mkdir(parents=True,exist_ok=True)
    errors=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN','/home/ubuntu/.local/bin/google-chrome'),
                                 args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        context=browser.new_context(viewport={'width':1440,'height':1200})
        context.route('**/gate3d.js',lambda route:route.fulfill(body=source,content_type='text/javascript'))
        context.add_init_script('window.lightingCSP=[];document.addEventListener("securitypolicyviolation",e=>lightingCSP.push(e.violatedDirective))')
        page=context.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda message:errors.append(message.text) if message.type=='error' else None)
        page.goto(BASE+'/#config')
        canvas=page.locator('#configPreview canvas')
        canvas.scroll_into_view_if_needed()
        expect(canvas).to_have_attribute('data-model','garage',timeout=120000)
        results={}
        for case in ['normal','spike']:
            result=page.locator('#configPreview .gate-preview').evaluate('(h,args)=>h.__lightingTest.capture(args.spike,args.full,args.hoverDuring)',{'spike':case=='spike','full':args.stage=='after','hoverDuring':case=='spike'})
            pictures=result.pop('pictures')
            deltas=[abs(a['mean']-b['mean']) for a,b in zip(result['rows'],result['rows'][1:])]
            result['max_delta']=max(deltas)
            result['dpr_mid_motion']=sorted({r['dpr'] for r in result['rows'] if 0<r['opening']<1})
            results[case]=result
            if result['hoverEvents']:
                print('Closing hover events:',result['hoverEvents'],flush=True)
            for picture in pictures:
                (OUT/f'{args.stage}_{case}_{picture["frame"]+1:03d}.png').write_bytes(base64.b64decode(picture['png'].split(',')[1]))
            rows=result['rows']
            print(f'{args.stage}/{case}: max adjacent brightness delta {max(deltas):.3f}/255; motion DPR {result["dpr_mid_motion"]}; quality {sorted({r["quality"] for r in rows})}; calls {min(r["calls"] for r in rows)}–{max(r["calls"] for r in rows)}',flush=True)
        (OUT/f'{args.stage}.json').write_text(json.dumps(results,indent=2))
        assert not errors,errors
        assert not page.evaluate('window.lightingCSP')
        context.close()
        review=browser.new_page(viewport={'width':1400,'height':1200})
        before=json.loads((OUT/'before.json').read_text()) if (OUT/'before.json').exists() else results
        graph(review,before,results if args.stage=='after' else None,OUT/f'brightness_{args.stage}.png')
        files=sorted(OUT.glob(f'{args.stage}_normal_*.png'))
        if len(files)>24:
            files=sorted(set(files[::8]+files[-8:]))
        review.set_content('<style>body{margin:0;background:#141b22;color:white;font:16px sans-serif}.grid{display:grid;grid-template-columns:repeat(4,1fr)}figure{margin:8px}img{width:100%}</style><div class="grid">'+''.join(f'<figure><img src="data:image/png;base64,{base64.b64encode(f.read_bytes()).decode()}"><figcaption>{html.escape(f.stem)}</figcaption></figure>' for f in files)+'</div>')
        review.screenshot(path=str(OUT/f'closing_{args.stage}.png'),full_page=True)
        browser.close()
    if args.stage=='after':
        for case,result in results.items():
            if case=='spike':
                events=result['hoverEvents']
                assert [event['hovered'] for event in events]==[True,False],events
                assert all(0<event['opening']<1 and event['beforeDpr']==event['afterDpr'] for event in events),events
                assert all(event['visualUnchanged'] for event in events),events
            assert result['max_delta']<1.5,(case,result['max_delta'])
            assert len(result['dpr_mid_motion'])==1,(case,result['dpr_mid_motion'])
            rows=result['rows']
            assert {r['quality'] for r in rows}=={'ambient-occlusion'},case
            for a,b in zip(rows,rows[1:]):
                if a['opening']!=b['opening']:
                    assert b['shadows']>a['shadows'],(a,b)
        print('Closing continuity: lower-zone delta <1.5/255, fixed motion DPR, shadow update on every moving frame; console/CSP clean.')


if __name__=='__main__':
    main()
