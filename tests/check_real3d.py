"""Isolated before/after captures and renderer budgets; requires optional Playwright."""
import argparse
import gzip
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('phase', choices=('before', 'after'))
    args = parser.parse_args()
    out = Path('/home/ubuntu/appdata/claude')
    base = os.getenv('FRONTEND_URL', 'http://127.0.0.1:8094')
    results, errors = [], []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.getenv('CHROME_BIN', '/home/ubuntu/.local/bin/google-chrome'), headless=True,
            args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for width in (1440, 390):
            for kind in ('garage', 'sliding', 'swing'):
                context = browser.new_context(viewport={'width': width, 'height': 1400 if width == 1440 else 1850}, device_scale_factor=2)
                page = context.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
                page.goto(base + '/#config')
                page.evaluate('document.fonts.ready')
                controls = page.locator('#configControls')
                controls.locator('[name=type]').select_option(kind)
                controls.locator('[name=width]').fill('3000' if kind == 'garage' else '4200')
                controls.locator('[name=height]').fill('2200')
                controls.locator('[name=color][value="7016"]').check()
                canvas = page.locator('#configPreview .gate-canvas')
                expect(canvas).to_be_visible(timeout=30000)
                expect(canvas).to_have_attribute('data-frames', re.compile(r'\d+'), timeout=30000)
                page.evaluate('() => {Object.defineProperty(document,"hidden",{value:true,configurable:true});document.dispatchEvent(new Event("visibilitychange"));}')
                page.locator('#configPreview .gate-preview').screenshot(path=str(out / f'real3d_{args.phase}_{kind}_{width}.png'), scale='css')
                if kind == 'garage':
                    page.screenshot(path=str(out / f'real3d_{args.phase}_config_{width}.png'), scale='css')
                results.append({'type': kind, 'viewport': width, **canvas.evaluate('(el) => ({...el.dataset})')})
                if args.phase == 'after':
                    stats = results[-1]
                    assert int(stats['calls']) <= 120 and int(stats['triangles']) <= 30000, stats
                    assert int(stats['textures']) <= 12, stats
                    assert int(stats['geometries']) <= 40, stats
                    assert int(stats['shadowSize']) <= (512 if width == 390 else 1024), stats
                    if kind == 'garage' and width == 390:
                        page.evaluate('() => {window.gateLoss = document.querySelector("#configPreview canvas").getContext("webgl2").getExtension("WEBGL_lose_context");window.gateLoss.loseContext();}')
                        fallback = page.locator('#configPreview .gate-fallback')
                        expect(fallback).to_be_visible()
                        page.evaluate('() => {delete document.hidden;document.dispatchEvent(new Event("visibilitychange"));window.gateLoss.restoreContext();}')
                        expect(fallback).to_be_hidden(timeout=30000)
                        page.locator('#configPreview .gate-preview').screenshot(path=str(out / 'real3d_restored_garage_390.png'), scale='css')
                        print('Context loss: SVG restored; context restoration rebuilds PMREM and renders the model again.')
                context.close()
        browser.close()
    print(json.dumps(results, ensure_ascii=False, indent=2))
    print('Console errors:', errors)
    assert not errors
    (out / f'real3d_{args.phase}_metrics.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))
    if args.phase == 'after':
        root = Path(__file__).resolve().parents[1]
        for name in ('gate3d.js', 'vendor/RoomEnvironment.js'):
            data = (root / 'static' / name).read_bytes()
            print(f'{name}: {len(data)} raw bytes; {len(gzip.compress(data, mtime=0))} gzip bytes')


if __name__ == '__main__':
    main()
