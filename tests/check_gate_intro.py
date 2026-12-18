"""Check the entrance animation against an isolated FRONTEND_URL. No form submissions."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
OUT = Path(os.getenv('INTRO_OUT', '/home/ubuntu/appdata/gate-intro'))


def check_lift(browser, width, height):
    mobile = width < 600
    page = browser.new_page(viewport={'width': width, 'height': height},
                            is_mobile=mobile, has_touch=mobile)
    # Pause the JS fallback timer while capturing the animation frame by frame.
    page.clock.install(time=1_700_000_000)
    page.clock.pause_at(1_700_000_001)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto(BASE, wait_until='domcontentloaded')
    gate = page.locator('.gate-intro')
    page.wait_for_function('document.querySelector(".gate-intro")?.getAnimations().length', polling=25)
    expect(gate).to_have_attribute('aria-hidden', 'true')
    gate.evaluate('''el => el.getAnimations({subtree:true}).forEach(animation => {
        animation.pause();
        animation.currentTime = 0;
    })''')
    assert gate.bounding_box() == dict(x=0, y=0, width=width, height=height)
    page.wait_for_load_state('load')
    page.screenshot(path=OUT / f'closed-{width}.png')
    gate.evaluate('el => el.getAnimations({subtree:true}).forEach(a => a.currentTime = 1000)')
    box = gate.bounding_box()
    assert -height * .85 < box['y'] < -height * .25
    assert abs(gate.locator('.gate-intro-shade').bounding_box()['y']) < 1
    panels = gate.locator('.gate-intro-panel')
    assert panels.count() == 4
    assert panels.nth(2).bounding_box()['height'] < panels.nth(3).bounding_box()['height']
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth && scrollY === 0')
    page.screenshot(path=OUT / f'lift-{width}.png')
    gate.evaluate('el => el.getAnimations({subtree:true}).forEach(a => a.play())')
    expect(gate).to_have_count(0)
    expect(page.locator('#banner')).to_be_visible()
    page.reload()
    expect(gate).to_have_count(0)
    page.goto(BASE + '/#catalog')
    page.goto(BASE + '/#home')
    expect(gate).to_have_count(0)
    assert not errors, errors
    page.close()
    print(f'{width}: lift, removal, reload and navigation OK')


def check_skip(browser, action):
    page = browser.new_page(has_touch=True)
    page.goto(BASE, wait_until='domcontentloaded')
    gate = page.locator('.gate-intro')
    expect(gate).to_be_visible()
    if action == 'motion':
        page.emulate_media(reduced_motion='reduce')
    elif action == 'key':
        page.keyboard.press('Tab')
        expect(page.locator('.skip-link')).to_be_focused()
    elif action == 'tap':
        page.touchscreen.tap(100, 100)
    else:
        page.mouse.click(100, 100)
    expect(gate).to_have_count(0, timeout=500)
    page.close()


def check_bypass(browser, mode):
    page = browser.new_page(java_script_enabled=mode != 'no-js',
                            reduced_motion='reduce' if mode == 'reduce' else 'no-preference')
    if mode == 'storage':
        page.add_init_script('Object.defineProperty(window,"sessionStorage",{get(){throw Error()}})')
    requests = []
    page.on('request', lambda request: requests.append(request.url))
    page.goto(BASE + ('/#production' if mode == 'direct' else '/'))
    expect(page.locator('.gate-intro')).to_have_count(0)
    assert not any('/images/intro-' in url for url in requests)
    page.close()


def check_slow_texture(browser):
    page = browser.new_page()
    pending = []
    page.route('**/intro-gate.webp', lambda route: pending.append(route))
    page.goto(BASE, wait_until='domcontentloaded')
    gate = page.locator('.gate-intro')
    assert gate.evaluate('el => el.getAnimations({subtree:true}).length') == 0
    expect(gate).to_have_count(0, timeout=1800)
    assert pending
    for route in pending:
        route.continue_()
    page.wait_for_load_state('load')
    expect(gate).to_have_count(0)
    page.close()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'),
                                    args=['--no-sandbox', '--disable-webgl'])
        check_lift(browser, 1440, 900)
        check_lift(browser, 390, 844)
        check_slow_texture(browser)
        for action in ('click', 'tap', 'key', 'motion'):
            check_skip(browser, action)
        for mode in ('no-js', 'reduce', 'storage', 'direct'):
            check_bypass(browser, mode)
        browser.close()
        print('Skip and bypass checks OK')
