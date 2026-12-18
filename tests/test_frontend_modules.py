from pathlib import Path
import re

from fastapi.testclient import TestClient
import pytest

from app import create_app


STATIC = Path(__file__).resolve().parents[1] / 'static'
MODULES = [STATIC / 'app.js', *sorted(path for directory in ('api', 'components', 'services', 'utils')
                                  for path in (STATIC / directory).rglob('*.js'))]
LAZY_3D = {STATIC / 'services' / name for name in ('sectional-door.js', 'garage-rendering.js', 'garage-details.js', 'garage-geometry.js')}


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / 'modules.sqlite3')) as client:
        yield client


@pytest.mark.parametrize('path', MODULES, ids=lambda path: str(path.relative_to(STATIC)))
def test_nested_module_serving_and_revalidation(client, path):
    url = '/static/' + str(path.relative_to(STATIC))
    response = client.get(url, headers={'Accept-Encoding': 'identity'})
    assert response.status_code == 200
    assert response.headers['content-type'].split(';')[0] in ('text/javascript', 'application/javascript')
    assert response.content == path.read_bytes()
    assert client.get(url, headers={'If-None-Match': response.headers['etag']}).status_code == 304
    assert client.get(url, headers={'If-Modified-Since': response.headers['last-modified']}).status_code == 304
    compressed = client.get(url, headers={'Accept-Encoding': 'gzip'})
    assert compressed.content == response.content
    if len(response.content) >= 1024:
        assert compressed.headers['content-encoding'] == 'gzip'
        assert compressed.headers['vary'] == 'Accept-Encoding'


def test_module_graph_is_local_acyclic_and_keeps_3d_lazy(client):
    visited = set()

    def visit(path, stack=()):
        assert path not in stack, stack + (path,)
        if path in visited:
            return
        visited.add(path)
        source = path.read_text()
        for name in re.findall(r'(?m)^import\s+[\s\S]*?\sfrom\s+[\'"]([^\'"]+)[\'"]', source):
            assert name.startswith('.')
            dependency = (path.parent / name).resolve()
            assert dependency.is_relative_to(STATIC) and dependency.is_file()
            visit(dependency, stack + (path,))

    visit(STATIC / 'app.js')
    visit(STATIC / 'components' / 'gate-intro.js')
    assert visited == set(MODULES) - LAZY_3D
    assert STATIC / 'gate3d.js' not in visited
    eager = visited.copy()
    visit(STATIC / 'gate3d.js')
    assert LAZY_3D <= visited - eager
    for path in MODULES:
        if path.parent.name != 'api':
            assert not re.search(r'\bfetch\s*\(', path.read_text()), path
    page = client.get('/')
    assert "script-src 'self'" in page.headers['content-security-policy']
    assert page.text.index('/static/components/gate-intro.js') < page.text.index('/static/app.js')
    for preload in re.findall(r'<link rel="modulepreload" href="([^"]+)"', page.text):
        assert (STATIC.parent / preload.lstrip('/')).resolve() in eager


def test_intro_images_are_lightweight_and_local(client):
    css = client.get('/static/style.css').text
    for name in ('intro-gate', 'intro-shadow'):
        path = f'/static/images/{name}.webp'
        assert path in css
        image = client.get(path)
        assert image.status_code == 200 and image.headers['content-type'] == 'image/webp'
        assert len(image.content) < 120_000
