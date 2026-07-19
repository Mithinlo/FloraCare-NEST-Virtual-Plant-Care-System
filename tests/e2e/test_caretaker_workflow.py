from playwright.sync_api import Page, expect

def test_caretaker_workflow(page: Page, test_server):
    # 1. Login
    page.goto("http://127.0.0.1:5001/login")
    page.fill("#email", "testcaretaker@example.com")
    page.fill("#password", "password")
    page.click("button[type='submit']")
    
    # 2. Verify redirect and tabs
    page.wait_for_url("**/caretaker/dashboard")
    expect(page.locator("h1")).to_contain_text("Welcome, Caretaker!")
    expect(page.locator("button:has-text('Browse Jobs')").first).to_be_visible()
    expect(page.locator("button:has-text('Track Applications')").first).to_be_visible()
    expect(page.locator("button:has-text('Perform Tasks')").first).to_be_visible()

