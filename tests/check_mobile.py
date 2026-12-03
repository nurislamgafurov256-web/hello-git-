"""Mobile form regressions against FRONTEND_URL (no leads sent)."""
import os

from playwright.sync_api import expect, sync_playwright


def main():
    base = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'), args=['--no-sandbox'])
        for observer in (True, False):
            context = browser.new_context(viewport={'width': 360, 'height': 740}, is_mobile=True, has_touch=True, reduced_motion='reduce')
            if not observer:
                context.add_init_script('window.IntersectionObserver = undefined')
            page = context.new_page()
            errors, requests = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('request', lambda request: requests.append(request.url) if request.url.endswith('/api/lead') else None)
            page.goto(base + '/#home')
            bar = page.locator('.mobile-contact')
            expect(bar).to_be_visible()
            form = page.locator('#app form.lead-form')
            submit = form.locator('button[type=submit]')
            submit.evaluate('e=>e.scrollIntoView({block:"end",behavior:"instant"})')
            expect(bar).to_be_hidden()
            assert bar.evaluate('e=>e.inert')
            for field, value, message in [('name', '', 'Укажите ваше имя'), ('phone', '', 'Укажите российский номер'), ('phone', '91612', 'Укажите российский номер'), ('consent', None, 'Подтвердите согласие')]:
                form.locator('[name=name]').fill('Мобильная проверка')
                form.locator('[name=phone]').fill('9161234567')
                if value is not None:
                    form.locator(f'[name={field}]').fill(value)
                submit.tap()
                error_id = form.locator(f'[name={field}]').get_attribute('data-error-id')
                assert error_id
                expect(page.locator('#' + error_id)).to_contain_text(message)
            assert not requests
            checkbox = form.locator('[name=consent]').bounding_box()
            assert checkbox['width'] == checkbox['height'] == 22
            page.goto(base + '/#cat-sliding')
            expect(bar).to_be_visible()
            assert not bar.evaluate('e=>e.inert')
            assert page.locator('.side a').evaluate_all('es=>es.every(e=>e.scrollWidth<=e.clientWidth+1)')
            assert page.locator('.toolbar select').bounding_box()['height'] >= 44
            assert page.locator('#q').bounding_box()['height'] >= 44
            assert not errors, errors
            context.close()
        browser.close()
    print('Mobile: bar hidden/inert at form, restored off form; Russian validation blocks requests; category labels and 44px controls fit; all work without IntersectionObserver.')


if __name__ == '__main__':
    main()
