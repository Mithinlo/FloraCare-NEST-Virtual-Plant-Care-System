def test_register_success(client, mock_db):
    res = client.post('/api/register', json={
        "name": "Test User",
        "email": "testuser@example.com",
        "password": "SecurePass123!",
        "role": "customer"
    })
    assert res.status_code == 201
    assert res.json["success"] is True

def test_register_missing_fields(client):
    res = client.post('/api/register', json={
        "email": "testuser@example.com",
        "role": "customer"
    })
    assert res.status_code == 400

def test_login_success(client, mock_db):
    # First register
    client.post('/api/register', json={
        "name": "Login User",
        "email": "loginuser@example.com",
        "password": "SecurePass123!",
        "role": "customer"
    })
    
    # Then login
    res = client.post('/api/login', json={
        "email": "loginuser@example.com",
        "password": "SecurePass123!"
    })
    assert res.status_code == 200
    assert res.json["success"] is True
    assert "csrf_token" in res.json["data"]

def test_login_invalid_password(client, mock_db):
    client.post('/api/register', json={
        "name": "Login User 2",
        "email": "loginuser2@example.com",
        "password": "SecurePass123!",
        "role": "customer"
    })
    
    res = client.post('/api/login', json={
        "email": "loginuser2@example.com",
        "password": "wrongpassword"
    })
    assert res.status_code == 401

def test_logout(client, mock_db):
    res = client.post('/api/logout')
    assert res.status_code == 200
    assert res.json["success"] is True
