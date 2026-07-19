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

def test_request_withdrawal_insufficient_funds(client, auth_headers):
    res = client.post('/api/wallet/withdraw', headers=auth_headers, json={
        "amount": 1000,
        "upi_method": "gpay",
        "upi_id": "owner@upi"
    })
    assert res.status_code == 400
    assert "Insufficient balance" in res.json["error"]

def test_request_withdrawal_invalid_method(client, auth_headers):
    res = client.post('/api/wallet/withdraw', headers=auth_headers, json={
        "amount": 100,
        "upi_method": "invalid_method",
        "upi_id": "owner@upi"
    })
    assert res.status_code == 400
    assert "Invalid UPI method" in res.json["error"]
