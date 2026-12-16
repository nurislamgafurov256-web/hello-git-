"""Real pointer/touch events exercise door control independently from orbit."""
import os
import shutil
import subprocess
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from check_real3d import BASE, OUT, SOURCE

SOURCE = SOURCE.replace('host.__gateTest = { renderer,', '''host.__gateTest = { renderer,
    hoverAppearance(){render();return {frame:canvas.toDataURL('image/png'),hovered,cursor:canvas.style.cursor};},
    controls(){render(); const r=canvas.getBoundingClientRect();
      const screen=p=>{p.project(camera);return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};};
      const leaf = door.sections.flatMap(s=>[-.3,0,.3].map(x=>screen(s.localToWorld(new THREE.Vector3(x*door.width,0,0))))).find(p=>overDoor(p.x,p.y));
      return {leaf,opening,
        wall:screen(new THREE.Vector3(-door.width/2-.25,door.height*.5,.02)),
        distance:Math.max(40,Math.abs(new THREE.Vector3(0,door.travel,-.46).project(camera).y-
          new THREE.Vector3(0,0,-.46).project(camera).y)*r.height/2),
        orbit:[yaw,pitch],carriage:door.root.getObjectByName('Automation carriage').position.z};},''')


def instrument(context):
    context.route('**/gate3d.js', lambda route: route.fulfill(body=SOURCE, content_type='text/javascript'))


def audit(page, hero=False):
    page.goto(BASE + ('/#home' if hero else '/#config'))
    host = page.locator('.slide.on .hero-film' if hero else '#configPreview .gate-preview')
    canvas = host.locator('canvas')
    canvas.scroll_into_view_if_needed()
    expect(canvas).to_have_attribute('data-model', 'garage', timeout=90000)
    host.evaluate('(h)=>h.__gateTest.freeze(0,true)')
    controls = lambda: host.evaluate('(h)=>h.__gateTest.controls()')
    value = lambda: float(canvas.get_attribute('data-opening'))
    start = controls()
    p = start['leaf']
    assert p is not None,start
    appearance = lambda: host.evaluate('(h)=>h.__gateTest.hoverAppearance()')
    page.mouse.move(0,0)
    before_hover = appearance()
    page.mouse.move(p['x'],p['y'])
    on_hover = appearance()
    assert on_hover['hovered'] and on_hover['cursor']=='grab',on_hover['cursor']
    assert on_hover['frame']==before_hover['frame'],'Door pixels changed on hover entry'
    page.mouse.move(0,0)
    after_hover = appearance()
    assert not after_hover['hovered']
    assert after_hover['frame']==before_hover['frame'],'Door pixels changed on hover exit'
    print(('Hero' if hero else 'Configurator')+': hover enter/leave preserves identical canvas pixels; grab cursor retained.',flush=True)
    if not hero:page.clip_start=time.monotonic()
    page.mouse.move(p['x'], p['y'])
    page.mouse.down()
    values, carriages = [], []
    for fraction in (.1,.2,.3,.4,.5):
        page.mouse.move(p['x'], p['y']-fraction*start['distance'])
        values.append(value());carriages.append(controls()['carriage'])
    assert all(b > a for a,b in zip([0]+values,values)), values
    assert abs(values[-1]-.5)<.015, values
    assert all(b<a for a,b in zip([start['carriage']]+carriages,carriages)), carriages
    assert controls()['orbit']==start['orbit'], (start,controls())
    page.mouse.up()
    held=value();page.wait_for_timeout(400)
    assert value()==held, (held,value())
    expect(host.locator('button')).to_have_text('Закрыть ворота' if controls()['opening']>=.5 else 'Открыть ворота')
    p=controls()['leaf'];distance=controls()['distance']
    page.mouse.move(p['x'],p['y']);page.mouse.down()
    for fraction in (.1,.25,.5):
        page.mouse.move(p['x'],p['y']-distance*fraction)
    page.mouse.up();page.wait_for_timeout(600)
    assert value()==1
    if not hero:page.clip_end=time.monotonic()
    host.evaluate('(h)=>h.__gateTest.freeze(.5,true)')
    held=.5
    wall = controls()['wall'];before=controls()['orbit']
    page.mouse.move(wall['x'],wall['y']);page.mouse.down()
    page.mouse.move(wall['x']+30,wall['y']+10,steps=4);page.mouse.up()
    page.wait_for_timeout(500)
    assert value()==held and controls()['orbit']!=before, (value(),held)
    host.locator('button').click()
    page.wait_for_function('(selector)=>Number(document.querySelector(selector+" canvas").dataset.opening)<.001',
        arg='.slide.on .hero-film' if hero else '#configPreview')
    p = controls()['leaf'];page.mouse.click(p['x'],p['y'])
    expect(canvas).to_have_attribute('data-opening','1.0000',timeout=10000)
    expect(host.locator('button')).to_have_text('Закрыть ворота')
    canvas.focus();canvas.press('ArrowDown')
    expect(canvas).to_have_attribute('data-opening','0.9000',timeout=10000)
    canvas.press('ArrowUp')
    expect(canvas).to_have_attribute('aria-valuenow','100',timeout=10000)
    host.locator('button').click()
    expect(canvas).to_have_attribute('data-opening','0.0000',timeout=10000)
    p=controls()['leaf'];distance=controls()['distance']
    page.mouse.move(p['x'],p['y']);page.mouse.down()
    page.mouse.move(p['x'],p['y']-distance*1.2,steps=10);page.mouse.up()
    assert value()==1
    expect(host.locator('button')).to_have_text('Закрыть ворота')
    host.evaluate('(h)=>h.__gateTest.freeze(.5,true)')
    p=controls()['leaf'];page.mouse.move(p['x'],p['y']);page.mouse.down()
    page.mouse.move(p['x'],p['y']+controls()['distance']*.25,steps=5)
    partial=value();canvas.dispatch_event('pointercancel', {'pointerId':1})
    page.mouse.up();page.wait_for_timeout(300)
    assert 0<partial<1 and value()==partial, partial
    assert canvas.evaluate('(c)=>c.style.touchAction')==''
    print(('Hero' if hero else 'Configurator')+': monotonic drag, immediate 50% pose, fixed orbit, moving carriage, release/cancel hold, click toggle, button sync, keyboard and clamping passed.',flush=True)
    return host


def swipe(page, session, start, end):
    session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(start,id=1)]})
    for i in range(1,13):
        point={key:start[key]+(end[key]-start[key])*i/12 for key in ('x','y')}
        session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[dict(point,id=1)]})
        page.wait_for_timeout(30)
    session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    page.wait_for_timeout(400)


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN','/home/ubuntu/.local/bin/google-chrome'),
            args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        errors=[];violations=[]
        context=browser.new_context(viewport={'width':1440,'height':1200},record_video_dir=str(OUT/'video'),record_video_size={'width':1440,'height':1200})
        instrument(context);recording_start=time.monotonic();page=context.new_page()
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('console',lambda message:errors.append(message.text) if message.type=='error' else None)
        page.expose_function('violation',lambda directive:violations.append(directive))
        page.add_init_script('document.addEventListener("securitypolicyviolation",e=>violation(e.violatedDirective))')
        page.add_init_script('''document.addEventListener('DOMContentLoaded',()=>{
          const cursor=document.createElement('div');cursor.setAttribute('aria-hidden','true');
          Object.assign(cursor.style,{position:'fixed',width:'16px',height:'16px',border:'2px solid #1264c9',
            borderRadius:'50%',background:'#ffffffb0',pointerEvents:'none',zIndex:'99999',display:'none',transform:'translate(-50%,-50%)'});
          document.body.append(cursor);document.addEventListener('pointermove',e=>Object.assign(cursor.style,{display:'block',left:e.clientX+'px',top:e.clientY+'px'}));
          document.addEventListener('pointerdown',()=>cursor.style.background='#1264c9b0');
          document.addEventListener('pointerup',()=>cursor.style.background='#ffffffb0');});''')
        audit(page)
        clip_start=max(0,page.clip_start-recording_start-.4);clip_duration=page.clip_end-page.clip_start+1
        audit(page,hero=True)
        video=page.video;context.close();video.save_as(str(OUT/'drag_full.webm'))
        if shutil.which('ffmpeg'):
            subprocess.run(['ffmpeg','-y','-loglevel','error','-ss',str(clip_start),'-i',str(OUT/'drag_full.webm'),
                '-t',str(clip_duration),'-c:v','libvpx-vp9','-b:v','1M',str(OUT/'drag.webm')],check=True)
            subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(OUT/'drag.webm'),'-c:v','libx264',
                '-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/'drag.mp4')],check=True)
        else:shutil.copyfile(OUT/'drag_full.webm',OUT/'drag.webm')
        context=browser.new_context(viewport={'width':390,'height':1200},is_mobile=True,has_touch=True)
        instrument(context);page=context.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(BASE+'/#config');host=page.locator('#configPreview .gate-preview');canvas=host.locator('canvas')
        canvas.scroll_into_view_if_needed();expect(canvas).to_have_attribute('data-model','garage',timeout=90000)
        host.evaluate('(h)=>h.__gateTest.freeze(0,true)')
        data=host.evaluate('(h)=>h.__gateTest.controls()');scroll=page.evaluate('scrollY')
        session=context.new_cdp_session(page)
        swipe(page,session,data['leaf'],dict(data['leaf'],y=data['leaf']['y']-data['distance']*.5))
        assert .45<float(canvas.get_attribute('data-opening'))<.55
        assert abs(page.evaluate('scrollY')-scroll)<2
        assert canvas.evaluate('(c)=>c.style.touchAction')==''
        point=host.evaluate('(h)=>h.__gateTest.controls().leaf')
        target='0.0000' if host.locator('button').inner_text()=='Закрыть ворота' else '1.0000'
        session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(point,id=1)]})
        session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        expect(canvas).to_have_attribute('data-opening',target,timeout=10000)
        point=host.evaluate('(h)=>h.__gateTest.controls().wall')
        swipe(page,session,point,dict(point,y=point['y']-160))
        assert page.evaluate('scrollY')>scroll+30
        scroll=page.evaluate('scrollY')
        swipe(page,session,{'x':10,'y':900},{'x':10,'y':400})
        assert page.evaluate('scrollY')>scroll+30
        print('Touch: real CDP swipe changes door without page scroll; tap toggles; touch-action restored; wall/outside swipes scroll page.',flush=True)
        assert not errors and not violations,(errors,violations)
        print('Console errors:',errors);print('CSP violations:',violations)
        context.close();browser.close()


if __name__=='__main__':
    main()
