from playwright.sync_api import Page, expect

def test_admin_workflow(page: Page, test_server):
    # 1. Login
    page.goto("http://127.0.0.1:5001/login")
    
    page.fill("#email", "admin@example.com")
    page.fill("#password", "admin123")
    page.click("button[type='submit']")
    
    # Check if we reached the admin dashboard
    page.wait_for_url("**/admin/dashboard")
    expect(page.locator("h1")).to_contain_text("Admin Dashboard")
    
    # 2. View queues
    expect(page.locator("h3:has-text('Payment Management')")).to_be_visible()
    expect(page.locator("button:has-text('Verify Screenshots')")).to_be_visible()

