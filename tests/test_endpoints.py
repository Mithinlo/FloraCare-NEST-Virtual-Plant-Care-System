import os
import pytest
from app import create_app

@pytest.fixture
def client():
    os.environ.setdefault("TESTING", "true")
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client

def test_health_endpoint(client):
    response = client.get('/health')
    assert response.status_code == 200
    assert response.json["success"] is True

def test_login_missing_fields(client):
    response = client.post('/api/login', json={"email": "test@example.com"})
    assert response.status_code == 400
