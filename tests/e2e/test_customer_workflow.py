from playwright.sync_api import Page, expect

def test_customer_workflow(page: Page, test_server):
    # 1. Login
    page.goto("http://127.0.0.1:5001/login")
    page.fill("#email", "testcustomer@example.com")
    page.fill("#password", "password")
    page.click("button[type='submit']")
    
    # 2. Verify redirect and tabs
    page.wait_for_url("**/customer/dashboard")
    expect(page.locator("h1")).to_contain_text("Customer Dashboard")
    expect(page.locator("button[data-section='nurseries']").first).to_be_visible()
    expect(page.locator("button[data-section='plants']").first).to_be_visible()
    expect(page.locator("button[data-section='orders']").first).to_be_visible()

