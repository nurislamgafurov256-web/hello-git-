"""Hero playback checks shared by the optional premium browser audit."""
import hashlib

import os
import re
from pathlib import Path

from browser_modules import module_evaluate

from playwright.sync_api import expect, sync_playwright


def video_context(browser, **options):
    context=browser.new_context(**options)
    context.add_init_script('const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith("webgl")?null:get.call(this,type,...args)}')
    return context


def release_focus(page):
    page.mouse.move(0, 0)
    page.locator('#q').focus()


def playing(page):
    page.wait_for_function('''() => {
      const v=document.querySelector('.slide.on video');
      return v&&!v.paused&&v.readyState>=2&&v.currentTime>0;
    }''')
    module_evaluate(page, 'stopBanner()')
    return page.locator('.slide.on video')


def stopped(page, video):
    expect(video).to_have_js_property('paused', True)
    before=video.evaluate('(v)=>v.currentTime')
    page.wait_for_timeout(250)
    assert abs(video.evaluate('(v)=>v.currentTime')-before)<.05


def check_hero(browser, base, out):
    touch=video_context(browser,viewport={'width':390,'height':1400},has_touch=True,is_mobile=True)
    page=touch.new_page()
    page.goto(base)
    video=playing(page)
    page.tap('.slide.on .lead-txt')
    expect(page.locator('#banner')).not_to_have_class(re.compile(r'\bpaused\b'))
    video=playing(page)
    page.locator('footer').scroll_into_view_if_needed();stopped(page,video)
    page.evaluate('scrollTo(0,0)');video=playing(page)
    start=video.evaluate('(v)=>v.currentTime');page.wait_for_timeout(300)
    assert video.evaluate('(v)=>v.currentTime')>start
    page.tap('.b-pause')
    expect(page.locator('.b-pause')).to_have_attribute('aria-pressed','true')
    page.locator('footer').scroll_into_view_if_needed();stopped(page,video)
    page.evaluate('scrollTo(0,0)');stopped(page,video)
    touch.close()
    print('Hero touch: non-interactive tap does not latch hover; scrolling away/back resumes playback; explicit Pause stays paused.')
    for width in (1440, 390):
        context=video_context(browser,viewport={'width':width,'height':1400})
        context.add_init_script('Object.defineProperty(navigator,"connection",{value:Object.assign(new EventTarget(),{saveData:false,effectiveType:"4g",downlink:10})})')
        page=context.new_page(); requests=[]; errors=[]; violations=[]
        page.on('request',lambda r:requests.append(r.url))
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.expose_function('reportHeroViolation',lambda value:violations.append(value))
        page.add_init_script('document.addEventListener("securitypolicyviolation",e=>reportHeroViolation(e.violatedDirective))')
        page.goto(base)
        video=playing(page)
        assert all('garage' in url for url in requests if '_loop' in url)
        assert page.locator('.slide:not(.on) video source').count()==0
        assert page.locator('.slide:not(.on) video').evaluate_all('(vs)=>vs.every(v=>v.preload==="none"&&v.paused)')
        for index,kind in enumerate(('garage',)):
            assert video.evaluate('(v)=>v.muted&&v.loop&&v.autoplay&&v.playsInline&&v.getAttribute("aria-hidden")==="true"')
            sources=video.locator('source').evaluate_all('(xs)=>xs.map(x=>[x.type,x.src])')
            assert [s[0] for s in sources]==['video/webm','video/mp4']
            expected=f'blender_{kind}_loop'+('_720' if width<=768 else '')
            assert all(expected+'.' in s[1] for s in sources),sources
            start=video.evaluate('(v)=>v.currentTime')
            first=hashlib.sha256(video.screenshot()).hexdigest()
            page.wait_for_timeout(750)
            assert video.evaluate('(v)=>v.currentTime')>start
            assert hashlib.sha256(video.screenshot()).hexdigest()!=first
            expect(page.locator('.slide.on .hero-film')).to_have_class('scene hero-film video-ready')
            video.screenshot(path=str(out/f'video_slide_{index}_{width}.png'))
            if index==0:
                page.screenshot(path=str(out/f'video_home_{width}.png'),scale='css')
            assert page.locator('.slide:not(.on) video').evaluate_all('(vs)=>vs.every(v=>v.paused&&v.preload==="none")')
        if width==1440:
            for resized,suffix in ((768,'_720.webm'),(769,'_loop.webm')):
                page.set_viewport_size({'width':resized,'height':1400})
                expect(video).to_have_attribute('data-variant','720' if resized==768 else '1280')
                video=playing(page)
                assert video.evaluate('(v)=>v.currentSrc').endswith(suffix),(resized,video.evaluate('(v)=>v.currentSrc'))
            page.evaluate('window.oldVideoSource=document.querySelector(".slide.on video source");navigator.connection.saveData=true;navigator.connection.dispatchEvent(new Event("change"));oldVideoSource.dispatchEvent(new Event("error"))')
            assert page.locator('.hero-film video source').count()==0
            assert page.locator('.slide.on .hero-film').get_attribute('data-failed') is None
            expect(page.locator('.slide.on picture img')).to_be_visible()
            page.evaluate('navigator.connection.saveData=false;navigator.connection.dispatchEvent(new Event("change"))')
            video=playing(page)
        page.locator('.b-pause').click()
        expect(page.locator('.b-pause')).to_have_attribute('aria-pressed','true')
        stopped(page,video)
        page.locator('.b-pause').click();release_focus(page);playing(page)
        page.locator('footer').scroll_into_view_if_needed();stopped(page,video)
        page.evaluate('scrollTo(0,0)');playing(page)
        page.evaluate('Object.defineProperty(document,"hidden",{value:true,configurable:true});document.dispatchEvent(new Event("visibilitychange"))')
        stopped(page,video)
        page.evaluate('delete document.hidden;document.dispatchEvent(new Event("visibilitychange"))')
        playing(page)
        page.evaluate('location.hash="catalog"');stopped(page,video)
        assert not any(any(name in url for name in ('gate3d','three.module','RoomEnvironment')) for url in requests)
        assert not errors and not violations,(errors,violations)
        context.close()
    print('Hero: Garage slide at 1440/390 play and advance visible frames; WebM before MP4; desktop/mobile sources match; inactive videos paused with preload=none.')
    print('Hero: carousel Pause, off-screen, hidden document and route navigation stop playback; returning resumes. Video fallback never requests Three.js. Console errors: []; CSP violations: [].')
    for mode in ('reduced','saveData','2g','slow-2g','noJS'):
        context=video_context(browser,viewport={'width':390,'height':1400},reduced_motion='reduce' if mode=='reduced' else 'no-preference',java_script_enabled=mode!='noJS')
        if mode in ('saveData','2g','slow-2g'):
            context.add_init_script('Object.defineProperty(navigator,"connection",{value:Object.assign(new EventTarget(),'+ ('{saveData:true}' if mode=='saveData' else '{effectiveType:"'+mode+'"}') +')})')
        page=context.new_page(); requests=[]
        page.on('request',lambda r:requests.append(r.url))
        page.goto(base);page.wait_for_load_state('networkidle')
        expect(page.locator('.slide.on picture img')).to_be_visible()
        assert not any('_loop' in url or 'three.module' in url for url in requests), (mode,requests)
        assert page.locator('.hero-film video source').count()==0
        if mode!='noJS':
            module_evaluate(page, 'show(1)');page.wait_for_timeout(100)
            assert page.locator('.hero-film video source').count()==0
        context.close()
    print('Hero fallbacks: reduced motion, Save-Data, 2g, slow-2g and no JS show posters without video requests.')
    print('Hero changes: 768/769 breakpoint switches sources; Save-Data unloads sources and resumes when disabled; detached source errors are ignored.')
    for failure in ('webm','all'):
        context=video_context(browser,viewport={'width':1440,'height':1100})
        page=context.new_page()
        page.route('**/static/video/*_loop*',lambda route:route.abort() if failure=='all' or route.request.url.endswith('.webm') else route.continue_())
        page.goto(base)
        if failure=='webm':
            video=playing(page)
            assert video.evaluate('(v)=>v.currentSrc.endsWith(".mp4")')
        else:
            expect(page.locator('.slide.on .hero-film')).to_have_attribute('data-failed','true')
            expect(page.locator('.slide.on picture img')).to_be_visible()
        context.close()
    print('Hero errors: failed WebM falls back to MP4; failed video leaves the poster visible.')


def check_glb_hero(browser, base, out):
    context=browser.new_context(viewport={'width':1440,'height':1100})
    page=context.new_page();errors=[];violations=[];requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('request',lambda r:requests.append(r.url))
    page.expose_function('glbViolation',lambda value:violations.append(value))
    page.add_init_script('document.addEventListener("securitypolicyviolation",e=>glbViolation(e.violatedDirective))')
    page.goto(base);module_evaluate(page, 'stopBanner()')
    canvas=page.locator('.slide.on .gate-canvas')
    expect(canvas).to_have_attribute('data-model','garage',timeout=60000)
    assert not any('_loop.' in url for url in requests)
    assert any('/models/garage_building.glb' in url for url in requests)
    assert page.locator('.slide:not(.on) canvas').count()==0
    page.wait_for_function('()=>Number(document.querySelector(".slide.on canvas").dataset.opening)>.1')
    page.locator('.b-pause').click();page.wait_for_timeout(300)
    opening=canvas.get_attribute('data-opening');page.wait_for_timeout(300)
    assert canvas.get_attribute('data-opening')==opening
    canvas.focus();before=hashlib.sha256(canvas.screenshot()).hexdigest();canvas.press('ArrowRight');page.wait_for_timeout(500)
    assert hashlib.sha256(canvas.screenshot()).hexdigest()!=before
    page.locator('footer').scroll_into_view_if_needed()
    expect(page.locator('#banner canvas')).to_have_count(0)
    page.evaluate('scrollTo(0,0)')
    expect(page.locator('.slide.on canvas')).to_have_attribute('data-model','garage',timeout=60000)
    page.locator('.b-pause').click();release_focus(page);module_evaluate(page, 'stopBanner()')
    page.wait_for_function('()=>Number(document.querySelector(".slide.on canvas").dataset.opening)>.05')
    expect(page.locator('.slide.on canvas')).to_have_attribute('data-model','garage',timeout=60000)
    assert page.locator('#banner canvas').count()==1
    target = 0 if float(canvas.get_attribute('data-opening')) >= .5 else 1
    for value in (target, 1 - target):
        page.locator('.slide.on .gate-toggle').click()
        page.wait_for_function('(target)=>Math.abs(Number(document.querySelector(".slide.on canvas").dataset.opening)-target)<.01', arg=value)
    page.evaluate('location.hash="catalog"')
    expect(page.locator('#banner canvas')).to_have_count(0)
    assert not errors and not violations,(errors,violations)
    context.close()
    print('Hero GLB: fixed building; button opens and closes garage; arrow orbit changes pixels; Pause freezes opening; off-screen disposes the context; return resumes; single model stays bounded. Console errors: []; CSP violations: [].')


if __name__ == '__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN','/home/ubuntu/.local/bin/google-chrome'),headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        base=os.getenv('FRONTEND_URL','http://127.0.0.1:8094');out=Path('/home/ubuntu/appdata/claude')
        check_hero(browser,base,out);check_glb_hero(browser,base,out);browser.close()
