import requests

def test_api():
    base_url = "http://127.0.0.1:5000"
    session = requests.Session()
    
    # 1. Login as Admin
    print("Logging in as Admin...")
    login_res = session.post(f"{base_url}/api/login", json={
        "email": "admin@plantcare.com",
        "password": "AdminSecure123!"
    })
    print("Login Status:", login_res.status_code)
    print("Login Response:", login_res.json())
    
    # 2. Get CSRF token
    print("\nFetching CSRF token...")
    csrf_res = session.get(f"{base_url}/api/csrf-token")
    print("CSRF Status:", csrf_res.status_code)
    csrf_data = csrf_res.json()
    print("CSRF Response:", csrf_data)
    csrf_token = csrf_data["data"]["csrf_token"]
    
    # 3. Test Reject Payment
    print("\nTesting Reject Payment...")
    # Using one of the IDs from the screenshot
    target_id = "6a2827f22c7e580e96b218b3"
    
    headers = {
        "X-CSRF-Token": csrf_token,
        "Content-Type": "application/json"
    }
    
    reject_res = session.post(
        f"{base_url}/api/admin/payments/{target_id}/reject",
        headers=headers,
        json={}
    )
    print("Reject Status:", reject_res.status_code)
    print("Reject Response:", reject_res.json() if reject_res.headers.get("content-type") == "application/json" else reject_res.text)

if __name__ == "__main__":
    test_api()
