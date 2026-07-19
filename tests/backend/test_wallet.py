import pytest

@pytest.fixture
def auth_headers(client, mock_db):
    client.post('/api/register', json={
        "name": "Owner",
        "email": "owner@example.com",
        "password": "SecurePass123!",
        "role": "owner"
    })
    res = client.post('/api/login', json={"email": "owner@example.com", "password": "SecurePass123!"})
    assert res.status_code == 200
    return {}

def test_get_wallet_balance(client, auth_headers):
    res = client.get('/api/wallet', headers=auth_headers)
    assert res.status_code == 200
    data = res.json["data"]
    assert "available_balance" in data
    assert "total_earnings" in data

def test_get_wallet_transactions(client, auth_headers):
    res = client.get('/api/wallet', headers=auth_headers)
    assert res.status_code == 200
    assert "transactions" in res.json["data"]
    assert isinstance(res.json["data"]["transactions"], list)
