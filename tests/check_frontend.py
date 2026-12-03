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
        browser.close()


if __name__ == '__main__':
    main()
