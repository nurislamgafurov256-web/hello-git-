from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app import create_app


@pytest.mark.parametrize('name,mime', [
    ('production_loop.mp4', 'video/mp4'),
    ('production_loop.webm', 'video/webm'),
    ('production_poster.jpg', 'image/jpeg'),
])
def test_production_assets_are_local_cacheable_and_small(tmp_path, name, mime):
    asset = Path(__file__).resolve().parents[1] / 'static/video' / name
    assert 0 < asset.stat().st_size < 8_000_000
    with TestClient(create_app(tmp_path / 'production.sqlite3')) as client:
        response = client.get('/static/video/' + name)
        assert response.status_code == 200
        assert response.headers['content-type'].split(';')[0] == mime
        assert response.content == asset.read_bytes()
        cached = client.get('/static/video/' + name, headers={'If-None-Match': response.headers['etag']})
        assert cached.status_code == 304
        page = client.get('/')
        assert page.status_code == 200
        assert "media-src 'self'" in page.headers['content-security-policy']
