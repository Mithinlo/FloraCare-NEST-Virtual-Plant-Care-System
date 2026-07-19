import pytest
from io import BytesIO

@pytest.fixture
def auth_headers(client, mock_db):
    client.post('/api/register', json={
        "name": "Customer",
        "email": "cust@example.com",
        "password": "SecurePass123!",
        "role": "customer"
    })
    res = client.post('/api/login', json={"email": "cust@example.com", "password": "SecurePass123!"})
    assert res.status_code == 200
    return {}

def test_upload_screenshot_missing_file(client, auth_headers):
    res = client.post('/api/payments/upload-screenshot', headers=auth_headers, data={"order_id": "123"})
    assert res.status_code == 400
    assert "No file provided" in res.json["error"]

def test_upload_screenshot_missing_order(client, auth_headers):
    data = {
        "file": (BytesIO(b"dummy image data"), "test.png")
    }
    res = client.post('/api/payments/upload-screenshot', headers=auth_headers, data=data, content_type='multipart/form-data')
    assert res.status_code == 400
    assert "order_id is required" in res.json["error"]
