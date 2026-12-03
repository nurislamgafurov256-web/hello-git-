"""Optional browser regressions: pip install playwright; python tests/check_frontend.py."""
import os

from playwright.sync_api import sync_playwright


BASE = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')


def check_phone(page):
    phone = page.locator('form.lead-form input[type=tel]').first
    for number in ('+79991234567', '89991234567', '9991234567'):
        phone.fill('')
        phone.press_sequentially(number)
        assert phone.input_value() == '+7 (999) 123-45-67', (number, phone.input_value())
        phone.fill(number)
        assert phone.input_value() == '+7 (999) 123-45-67', (number, phone.input_value())
    phone.fill('8123456789')
    assert phone.input_value() == '+7 (812) 345-67-89'
    phone.fill('+7 (999) ')
    phone.press('End')
    phone.press('Backspace')
    phone.press('Backspace')
    assert phone.input_value() == '+7 (99'
    print('Phone: typed and pasted +79991234567 / 89991234567 / 9991234567 correct; Backspace works.')


def check_product_choice(page):
    page.goto(BASE + '/#item-1001')
    page.locator('header [data-modal=calc]').click()
    form = page.locator('#layer form.lead-form')
    form.locator('[name=door]').select_option(label='Автоматика')
    data = form.evaluate('(form) => leadPayload(form)')
    assert data['door'] == 'Автоматика'
    assert 'арт. 1001' in data['product']
    page.keyboard.press('Escape')
    page.locator('header [data-modal=call]').click()
    data = page.locator('#layer form.lead-form').evaluate('(form) => leadPayload(form)')
    assert data['door'] == 'Гаражные ворота'
    page.keyboard.press('Escape')
    print('Product context: explicit gate choice wins; absent choice falls back to product category.')


def check_large_cart(page):
    page.evaluate('() => { S.cart = Object.fromEntries(PRODUCTS.map(p => [p.id, 999])); save(); }')
    page.goto(BASE + '/#cart')
    form = page.locator('form.lead-form')
    data = form.evaluate('(form) => leadPayload(form)')
    assert len(data['cart_items']) <= 2000
    assert page.evaluate('items => PRODUCTS.every(p => items.includes(`арт. ${p.id} × 999 =`))', data['cart_items'])
    print(f"Largest cart: all catalog items × 999 retained in {len(data['cart_items'])}/2000 characters.")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'),
            headless=True, args=['--no-sandbox'],
        )
        page = browser.new_page()
        page.goto(BASE)
        page.wait_for_load_state('networkidle')
        check_phone(page)
        check_product_choice(page)
        check_large_cart(page)
        browser.close()


if __name__ == '__main__':
    main()
