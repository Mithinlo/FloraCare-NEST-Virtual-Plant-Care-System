import pytest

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

def test_get_orders_empty(client, auth_headers):
    res = client.get('/api/orders', headers=auth_headers)
    assert res.status_code == 200
    assert res.json["data"] == []

def test_create_order_missing_fields(client, auth_headers):
    res = client.post('/api/orders', headers=auth_headers, json={"plant_id": "123"})
    assert res.status_code == 400
