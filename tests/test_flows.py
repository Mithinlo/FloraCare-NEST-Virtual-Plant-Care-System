import os
import pytest
from app import create_app
from app.db import db_manager

@pytest.fixture
def client():
    os.environ.setdefault("TESTING", "true")
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as client:
        yield client

def test_login(client):
    response = client.post('/api/login', json={"email": "nonexistent@test.com", "password": "password"})
    assert response.status_code in [400, 401, 404]

def test_orders_unauthorized(client):
    response = client.get('/api/orders')
    assert response.status_code in [401, 403]

def test_wallet_unauthorized(client):
    response = client.get('/api/wallet')
    assert response.status_code in [401, 403]

def test_withdrawals_unauthorized(client):
    response = client.post('/api/wallet/withdraw', json={"amount": 10, "upi_method": "upi", "upi_id": "test@upi"})
    assert response.status_code in [401, 403]

def test_payments_history_unauthorized(client):
    response = client.get('/api/payments/history')
    assert response.status_code in [401, 403]
