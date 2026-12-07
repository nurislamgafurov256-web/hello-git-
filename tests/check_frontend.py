"""Optional browser regressions: pip install playwright; python tests/check_frontend.py."""
import json
import os
import time

from browser_modules import module_evaluate

from playwright.sync_api import expect, sync_playwright


BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
PHONE = '+7999' + str(int(time.time()) % 10000000).zfill(7)


def check_module_boundaries(page):
    assert page.evaluate('typeof S === "undefined" && typeof PRODUCTS === "undefined"')
    page.evaluate('''() => {
      const button = document.querySelector('[data-buy]');
      button.dataset.modal = 'call';
      document.addEventListener('click', () => window.clickBubbled = true, {once: true});
    }''')
    page.locator('[data-buy]').first.click()
    assert page.locator('#layer').evaluate('(el) => !el.firstElementChild')
    assert page.evaluate('window.clickBubbled')
    page.locator('header [data-modal=call]').first.click()
    page.locator('#layer .x').evaluate('(el) => el.dataset.buy = "1002"')
    page.locator('#layer .x').click()
    assert module_evaluate(page, 'S.cart[1002] === undefined')
    page.evaluate('localStorage.removeItem("vorota-shop")')
    page.reload()

    calls = []
    retry_token = str(time.time()) + '.module-test'

    def reply(route):
        calls.append(route.request.post_data_json)
        if len(calls) == 3:
            route.abort()
            return
        status, result = {
            1: (400, {'field': 'phone', 'detail': 'Проверка поля', 'retry_token': retry_token}),
            2: (500, {'detail': 'Ошибка доставки'}),
            4: (200, {'ok': True}),
        }[len(calls)]
        route.fulfill(status=status, content_type='application/json', body=json.dumps(result))

    page.route('**/api/lead', reply)
    form = page.locator('#app form.lead-form').first
    button = form.locator('button[type=submit]')
    button.click()
    assert calls == []
    form.locator('[name=name]').fill('Проверка модулей')
    form.locator('[name=phone]').fill('+79995551234')
    form.locator('[name=consent]').check()
    button.click()
    expect(form.locator('.field-error')).to_have_text('Проверка поля')
    expect(form.locator('[name=phone]')).to_be_focused()
    form.locator('[name=phone]').fill('+79995551234')
    button.click()
    expect(form.locator('.ok-msg')).to_have_text('Ошибка доставки')
    assert calls[1]['token'] == retry_token
    button.click()
    expect(form.locator('.ok-msg')).to_contain_text('Нет связи с сайтом.')
    button.click()
    expect(form.locator('.ok-msg')).to_contain_text('Спасибо! Заявка отправлена')
    expect(button).not_to_have_attribute('aria-disabled', 'true')
    expect(form.locator('[name=name]')).to_have_value('')
    page.unroute('**/api/lead', reply)
    print('Modules: no leaked globals; delegated click priority and bubbling preserved; empty form blocked; field/retry-token, server/network errors and success UI passed.')


def check_garage_only(page):
    inventory = module_evaluate(page, 'PRODUCTS.map(p=>[p.id,p.cat])')
    assert inventory == [[i, 'garage'] for i in range(1001, 1008)] + [[1024, 'auto']] + [[i, 'parts'] for i in range(1026, 1030)]
    assert page.locator('#banner .slide').count() == 1
    assert page.locator('#banner [data-video=garage]').count() == 1
    for category in ('sliding', 'swing', 'industrial', 'roller', 'barrier', 'unknown'):
        page.goto(BASE + '/#cat-' + category)
        expect(page).to_have_url(BASE + '/#catalog')
        expect(page.locator('.pcard')).to_have_count(12)
    for product_id in [*range(1008, 1024), 1025, 9999]:
        page.goto(BASE + f'/#item-{product_id}')
        expect(page).to_have_url(BASE + '/#catalog')
        expect(page.locator('.pcard')).to_have_count(12)
    page.evaluate('''localStorage.setItem('vorota-shop',JSON.stringify({cart:{1001:2,1008:3,1024:1},fav:[1001,1008],cmp:[1024,1025]}))''')
    page.reload()
    assert module_evaluate(page, '({cart:S.cart,fav:S.fav,cmp:S.cmp})') == {'cart': {'1001': 2, '1024': 1}, 'fav': [1001], 'cmp': [1024]}
    module_evaluate(page, 'S.q="несуществующий товар";location.hash="search"')
    expect(page.locator('.pcard')).to_have_count(0)
    expect(page.locator('.empty')).to_contain_text('Ничего не нашлось')
    page.evaluate('localStorage.removeItem("vorota-shop")')
    page.goto(BASE + '/#home')
    page.reload()
    print('Garage scope: 12 products/3 categories, stable IDs, one hero; all removed category/product hashes redirect to catalog; stale saved items pruned; empty search handled.')


def check_phone(page):
    phone = page.locator('form.lead-form input[type=tel]').first
    for number in ('+79991234567', '89991234567', '9991234567', '+ 7 999 123 45 67',
                   '+7 (999) 123-45-67', '8 999 123 45 67', '  +7 (999) 123-45-67  '):
        phone.fill('')
        phone.press_sequentially(number)
        assert phone.input_value() == '+7 (999) 123-45-67', (number, phone.input_value())
        phone.fill(number)
        assert phone.input_value() == '+7 (999) 123-45-67', (number, phone.input_value())
    phone.fill('8123456789')
    assert phone.input_value() == '+7 (812) 345-67-89'
    for number in ('+380501234567', '+12025550123'):
        phone.fill('')
        phone.press_sequentially(number)
        assert phone.input_value() == number
        assert not phone.evaluate('(input) => input.checkValidity()')
        phone.fill(number)
        assert phone.input_value() == number
        assert not phone.evaluate('(input) => input.checkValidity()')
    phone.fill('+79991234567')
    assert phone.evaluate('(input) => input.checkValidity()')
    print('Russian-only UI: typed/pasted +380 and +1 remain unchanged and invalid; +7 accepted.')
    phone.fill('+7 (999) ')
    phone.press('End')
    phone.press('Backspace')
    phone.press('Backspace')
    assert phone.input_value() == '+7 (99'
    print('Phone: typed/pasted +79991234567 / 89991234567 / 9991234567, + 7, brackets/dashes and surrounding spaces normalize correctly; Backspace works.')


def check_keyboard(page):
    page.goto(BASE)
    page.locator('.skip-link').focus()
    page.keyboard.press('Enter')
    expect(page.locator('main')).to_be_focused()
    assert page.locator('main #banner').is_visible()
    page.locator('.slide.on .hero-config').focus()
    page.keyboard.press('Enter')
    expect(page.locator('#app h1')).to_be_focused()

    city = page.locator('header [data-modal=city]')
    city.focus()
    page.keyboard.press('Enter')
    dialog = page.get_by_role('dialog', name='Выберите город')
    expect(dialog.get_by_role('heading')).to_be_focused()
    expect(page.locator('header')).to_have_attribute('inert', '')
    page.keyboard.press('Escape')
    expect(city).to_be_focused()

    page.goto(BASE + '/#item-1001')
    compare = page.locator('[data-cmp="1001"]').first
    expect(compare).to_have_attribute('aria-pressed', 'false')
    compare.focus()
    page.keyboard.press('Space')
    expect(compare).to_have_attribute('aria-pressed', 'true')
    expect(compare).to_be_focused()

    callback = page.locator('header [data-modal=call]')
    callback.focus()
    page.keyboard.press('Enter')
    form = page.get_by_role('dialog', name='Заказать звонок').locator('form')
    form.locator('[name=name]').fill('Проверка')
    phone = form.locator('[name=phone]')
    phone.fill('123')
    form.locator('[name=consent]').check()
    form.locator('button[type=submit]').focus()
    page.keyboard.press('Enter')
    expect(phone).to_be_focused()
    expect(phone).to_have_attribute('aria-invalid', 'true')
    expect(phone).to_have_accessible_description('Укажите российский номер телефона, например +7 (999) 123-45-67.')
    phone.fill(PHONE)
    expect(phone).not_to_have_attribute('aria-invalid', 'true')
    page.keyboard.press('Escape')
    expect(callback).to_be_focused()

    page.locator('header .logo').click()
    expect(page.locator('main')).to_be_focused()
    expect(page.locator('#banner')).to_be_visible()
    assert page.evaluate('scrollY') == 0


def check_product_choice(page):
    product_id = module_evaluate(page, "() => PRODUCTS.find(p => p.cat === 'garage').id")
    page.goto(BASE + f'/#item-{product_id}')
    page.locator('header [data-modal=calc]').click()
    form = page.locator('#layer form.lead-form')
    assert form.locator('[name=door]').input_value() == 'Гаражные ворота'
    form.locator('[name=door]').select_option(label='Автоматика')
    data = module_evaluate(form, '(form) => leadPayload(form)')
    assert data['door'] == 'Автоматика'
    assert f'арт. {product_id}' in data['product']
    form.evaluate('(form) => form.reset()')
    assert form.locator('[name=door]').input_value() == 'Гаражные ворота'
    page.keyboard.press('Escape')
    page.locator('header [data-modal=call]').click()
    data = module_evaluate(page.locator('#layer form.lead-form'), '(form) => leadPayload(form)')
    assert data['door'] == 'Гаражные ворота'
    page.keyboard.press('Escape')
    print('Product context: garage category preselected, reset preserves it, explicit choice wins; callback uses product category.')


def check_partnership_validation(page):
    page.goto(BASE + '/#partners')
    form = page.get_by_role('form', name='Заявка на сотрудничество')
    form.locator('[name=name]').fill('Проверка')
    form.locator('[name=phone]').fill(PHONE)
    form.locator('[name=consent]').check()
    submit = form.locator('button[type=submit]')
    company = form.locator('[name=company]')
    submit.click()
    expect(company).to_be_focused()
    expect(company).to_have_accessible_description('Укажите название компании.')
    company.fill('Демо')
    quantity = form.locator('[name=quantity]')
    for value in ('0', '1.5'):
        quantity.fill(value)
        submit.click()
        expect(quantity).to_be_focused()
        expect(quantity).to_have_accessible_description('Введите целое количество ворот от 1.')


def check_large_cart(page):
    module_evaluate(page, '() => { S.cart = Object.fromEntries(PRODUCTS.map(p => [p.id, 999])); save(); }')
    page.goto(BASE + '/#cart')
    form = page.locator('form.lead-form')
    data = module_evaluate(form, '(form) => leadPayload(form)')
    assert len(data['cart_items']) <= 2000
    assert module_evaluate(page, 'items => PRODUCTS.every(p => items.includes(`арт. ${p.id} × 999 =`))', data['cart_items'])
    print(f"Largest cart: all catalog items × 999 retained in {len(data['cart_items'])}/2000 characters.")


def choose_header_city(page, city):
    page.locator('header [data-modal=city]').click()
    page.locator(f'#layer [data-city="{city}"]').click()


def submit_form(page, form):
    form.locator('[name=consent]').check()
    page.wait_for_timeout(4000)
    with page.expect_response(lambda response: response.url.endswith('/api/lead') and response.request.method == 'POST') as response:
        form.locator('button[type=submit]').click()
    assert response.value.status == 200
    expect(form.locator('.ok-msg')).to_have_text('Спасибо! Заявка отправлена, мы скоро перезвоним.')


def check_city(page):
    page.goto(BASE + '/#home')
    form = page.locator('form.lead-form')
    choose_header_city(page, 'Москва')
    assert form.locator('[name=city]').input_value() == 'Москва'
    form.locator('[name=name]').fill('Проверка города')
    form.locator('[name=phone]').press_sequentially(PHONE)
    submit_form(page, form)
    assert form.locator('[name=city]').input_value() == 'Москва'
    form.locator('[name=city]').select_option(label='Уфа')
    choose_header_city(page, 'Санкт-Петербург')
    assert form.locator('[name=city]').input_value() == 'Уфа'
    assert page.locator('#cityName').inner_text() == 'Санкт-Петербург'
    form.locator('[name=name]').fill('Проверка сброса города')
    form.locator('[name=phone]').fill(PHONE)
    submit_form(page, form)
    assert form.locator('[name=city]').input_value() == 'Санкт-Петербург'
    choose_header_city(page, 'Казань')
    assert form.locator('[name=city]').input_value() == 'Казань'
    print(f'City: default tracks header, explicit Уфа preserved until submit; reset follows current header and clears override ({PHONE}).')


def check_cart_details(page):
    module_evaluate(page, '() => { S.cart = {1001: 1, 1002: 1}; save(); }')
    page.goto(BASE + '/#cart')
    form = page.locator('form.lead-form')
    form.locator('[name=name]').fill('Проверка заказа')
    form.locator('[name=phone]').fill(PHONE)
    form.locator('[name=city]').select_option(label='Уфа')
    form.locator('[name=comment]').fill('Доставить после 18:00 <без потерь>')
    form.locator('[name=installation]').uncheck()
    form.locator('[name=consent]').check()
    for selector, focus_after in (
            ('[data-qty="1001"][data-d="1"]', '[data-qty="1001"][data-d="1"]'),
            ('[data-del="1002"]', '[data-del="1001"]')):
        page.locator(selector).focus()
        page.keyboard.press('Enter')
        expect(page.locator(focus_after)).to_be_focused()
        assert form.locator('[name=name]').input_value() == 'Проверка заказа'
        assert form.locator('[name=phone]').input_value().replace(' ', '').replace('(', '').replace(')', '').replace('-', '') == PHONE
        assert form.locator('[name=city]').input_value() == 'Уфа'
        assert form.locator('[name=comment]').input_value() == 'Доставить после 18:00 <без потерь>'
        assert not form.locator('[name=installation]').is_checked()
        assert form.locator('[name=consent]').is_checked()
    choose_header_city(page, 'Казань')
    assert form.locator('[name=city]').input_value() == 'Уфа'
    data = module_evaluate(form, '(form) => leadPayload(form)')
    assert 'арт. 1001 × 2 =' in data['cart_items'] and '1002' not in data['cart_items']
    submit_form(page, form)
    print('Cart: name, phone, city override, comment, installation and consent survive quantity/removal; updated order submitted.')


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'),
            headless=True, args=['--no-sandbox'],
        )
        page = browser.new_page()
        page.goto(BASE)
        page.wait_for_load_state('networkidle')
        check_module_boundaries(page)
        check_garage_only(page)
        check_phone(page)
        check_keyboard(page)
        check_product_choice(page)
        check_partnership_validation(page)
        check_large_cart(page)
        check_city(page)
        check_cart_details(page)
        browser.close()


if __name__ == '__main__':
    main()
