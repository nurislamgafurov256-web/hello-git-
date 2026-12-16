"""Production playback/lazy-load/accessibility audit against the isolated app."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
OUT = Path(os.getenv('PRODUCTION_OUT', '/home/ubuntu/appdata/production-video'))


def audit(page, errors):
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
    page.add_init_script("""document.addEventListener('securitypolicyviolation', event => {
      window.productionCSP = [...(window.productionCSP || []), event.violatedDirective];
    });""")


def playing(page):
    try:
        page.wait_for_function("""() => {
          const v = document.querySelector('.production-video video');
          return v && !v.paused && v.currentTime > .2 && v.videoWidth === 1280;
        }""")
    except Exception:
        print(page.locator('.production-video').evaluate('h=>{const v=h.querySelector("video");return {html:h.outerHTML,hidden:document.hidden,time:v.currentTime,paused:v.paused,width:v.videoWidth,error:v.error?.message,rect:h.getBoundingClientRect().toJSON()}}'), flush=True)
        raise


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'),
                                    args=['--no-sandbox'])
        for width in (1440, 390):
            context = browser.new_context(viewport={'width': width, 'height': 1000 if width == 1440 else 844},
                                          reduced_motion='no-preference', is_mobile=width == 390, has_touch=width == 390)
            page = context.new_page()
            audit(page, errors)
            page.goto(BASE + '/#production')
            host = page.locator('.production-video')
            host.scroll_into_view_if_needed()
            playing(page)
            video = host.locator('video')
            button = host.locator('button')
            assert video.evaluate('(v)=>v.muted && v.loop && v.autoplay && v.playsInline && v.preload === "metadata"')
            assert video.locator('source').evaluate_all('(ss)=>ss.length===2 && ss.every(s=>!!s.src)')
            expect(button).to_have_attribute('aria-label', 'Приостановить видео')
            button.click()
            expect(video).to_have_js_property('paused', True)
            expect(button).to_have_attribute('aria-pressed', 'false')
            button.focus()
            page.keyboard.press('Space')
            playing(page)
            video.evaluate('(v)=>v.currentTime=v.duration-.15')
            page.wait_for_function('() => {const v=document.querySelector(".production-video video"); return v.currentTime<1 && !v.paused;}')
            assert abs(video.evaluate('(v)=>v.duration')-36)<.1
            button.click()
            video.evaluate('(v)=>v.currentTime=8')
            page.wait_for_function('() => {const v=document.querySelector(".production-video video");return !v.seeking && v.readyState>=2;}')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert host.evaluate('(h)=>Math.abs(h.offsetWidth/h.offsetHeight-16/9)<.03')
            page.screenshot(path=str(OUT/f'production_{width}.png'), full_page=True)
            assert not page.evaluate('window.productionCSP || []')
            page.evaluate('window.oldProductionVideo=document.querySelector(".production-video video");location.hash="about"')
            expect(host).to_have_count(0)
            assert page.evaluate('oldProductionVideo.paused && !oldProductionVideo.querySelector("source[src]")')
            context.close()
            print(f'Production {width}: muted autoplay, 36s loop wrap, pause/keyboard resume, safe 16:9 layout, route cleanup and screenshot OK.')
        context = browser.new_context(viewport={'width':390,'height':300}, reduced_motion='no-preference')
        page = context.new_page()
        audit(page, errors)
        requests = []
        page.on('request', lambda req: requests.append(req.url) if 'production_loop.' in req.url else None)
        page.goto(BASE+'/#production')
        host = page.locator('.production-video')
        assert host.bounding_box()['y'] >= 300
        assert not requests
        assert host.locator('source[src]').count()==0
        host.scroll_into_view_if_needed()
        playing(page)
        assert requests
        page.evaluate('scrollTo(0,0)')
        expect(host.locator('video')).to_have_js_property('paused', True)
        context.close()
        print('Lazy loading: offscreen video has no sources/requests; visibility starts loading; leaving viewport pauses playback.')
        for observer in (True, False):
            context = browser.new_context(viewport={'width':390,'height':844}, reduced_motion='reduce')
            if not observer:
                context.add_init_script('window.IntersectionObserver=undefined')
            page = context.new_page()
            audit(page, errors)
            page.goto(BASE+'/#production')
            host = page.locator('.production-video')
            host.scroll_into_view_if_needed()
            video = host.locator('video')
            button = host.locator('button')
            expect(button).to_be_visible()
            assert video.locator('source[src]').count()==0
            assert video.evaluate('(v)=>v.paused && !v.autoplay && !!v.poster')
            button.click()
            playing(page)
            page.emulate_media(reduced_motion='no-preference')
            expect(video).to_have_js_property('autoplay', True)
            page.emulate_media(reduced_motion='reduce')
            expect(video).to_have_js_property('paused', True)
            assert not page.evaluate('window.productionCSP || []')
            context.close()
        print('Reduced motion: poster without media requests, visible manual play button, explicit play and preference-change pause; also works without IntersectionObserver.')
        for fail_mp4 in (False, True):
            context = browser.new_context(reduced_motion='reduce')
            page = context.new_page()
            page.route('**/production_loop.webm', lambda route: route.fulfill(status=404,body='not found'))
            if fail_mp4:
                page.route('**/production_loop.mp4', lambda route: route.fulfill(status=404,body='not found'))
            page.goto(BASE+'/#production')
            host = page.locator('.production-video')
            host.scroll_into_view_if_needed()
            host.locator('button').click()
            if fail_mp4:
                expect(host.locator('[role=status]')).to_be_visible()
                expect(host.locator('button')).to_be_disabled()
            else:
                playing(page)
                assert host.locator('video').evaluate('(v)=>v.currentSrc.endsWith(".mp4")')
            context.close()
        print('Error cases: unavailable WebM falls back to MP4; two failed sources keep poster and show accessible unavailable state.')
        browser.close()
    assert not errors, errors
    print('Console errors: []')
    print('CSP violations: []')


if __name__ == '__main__':
    main()
