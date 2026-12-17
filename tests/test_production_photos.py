from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app import create_app


NAMES = ['hall-wood-panels', 'graphite-panels', 'brown-panel',
         'panel-insulation', 'white-raised-panels', 'tracks-and-rails']


@pytest.mark.parametrize('name', NAMES)
def test_production_photos_exist_and_are_cacheable(tmp_path, name):
    relative = f'/static/images/production/{name}.webp'
    asset = Path(__file__).resolve().parents[1] / relative.lstrip('/')
    assert 0 < asset.stat().st_size < 250_000
    with TestClient(create_app(tmp_path / 'photos.sqlite3')) as client:
        response = client.get(relative)
        assert response.status_code == 200
        assert response.headers['content-type'].split(';')[0] == 'image/webp'
        assert response.content == asset.read_bytes()
        assert client.get(relative, headers={'If-None-Match': response.headers['etag']}).status_code == 304
