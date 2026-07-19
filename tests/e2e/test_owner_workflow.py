from playwright.sync_api import Page, expect

def test_owner_workflow(page: Page, test_server):
    # 1. Login
    page.goto("http://127.0.0.1:5001/login")
    page.fill("#email", "testowner@example.com")
    page.fill("#password", "password")
    page.click("button[type='submit']")
    
    # 2. Verify redirect and dashboard
    page.wait_for_url("**/owner/dashboard")
    expect(page.locator("h1")).to_contain_text("Owner Dashboard")

