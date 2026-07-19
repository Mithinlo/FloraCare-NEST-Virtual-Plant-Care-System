import os
import time
from playwright.sync_api import sync_playwright

def take_screenshots():
    output_dir = r"C:\Users\bunny\.gemini\antigravity-ide\brain\fd8e122c-f842-4bed-bc44-133470d92002"
    os.makedirs(output_dir, exist_ok=True)
    
    base_url = "http://127.0.0.1:5000"
    
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        
        # Helper function to get a clean page
        def get_clean_page():
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            return context, context.new_page()

        # --- PERSONA 1: Public views & Customer ---
        context, page = get_clean_page()
        
        # 11.1 Home Page
        print("Capturing Home Page...")
        page.goto(f"{base_url}/")
        page.wait_for_timeout(2000)
        page.screenshot(path=os.path.join(output_dir, "11_1_homepage.png"))
        
        # 11.2 Registration Page
        print("Capturing Registration Page...")
        page.goto(f"{base_url}/register")
        page.wait_for_timeout(2000)
        page.screenshot(path=os.path.join(output_dir, "11_2_registration.png"))
        
        # 11.2 Login Page
        print("Capturing Login Page...")
        page.goto(f"{base_url}/login")
        page.wait_for_timeout(2000)
        page.screenshot(path=os.path.join(output_dir, "11_3_login.png"))
        
        # Log in as Customer
        print("Logging in as Customer...")
        page.fill("#email", "customer@test.com")
        page.fill("#password", "CustomerSecure123!")
        page.click("button[type='submit']")
        page.wait_for_url(f"{base_url}/customer/dashboard")
        page.wait_for_timeout(2000)
        
        # 11.4 Customer Page
        print("Capturing Customer Dashboard...")
        page.screenshot(path=os.path.join(output_dir, "11_4_customer_dashboard.png"))
        
        # 11.5 Nurseries Page
        print("Capturing Nurseries Page...")
        page.goto(f"{base_url}/nurseries")
        page.wait_for_timeout(2000)
        page.screenshot(path=os.path.join(output_dir, "11_5_nurseries.png"))
        
        # 11.6 Plants Page
        print("Capturing Plants Page...")
        page.goto(f"{base_url}/plants")
        page.wait_for_timeout(2000)
        page.screenshot(path=os.path.join(output_dir, "11_6_plants.png"))
        
        # 11.7 Payment Page
        print("Capturing Payment Page...")
        page.goto(f"{base_url}/payment")
        page.wait_for_timeout(2000)
        page.screenshot(path=os.path.join(output_dir, "11_7_payment.png"))
        
        context.close()

        # --- PERSONA 2: Owner ---
        print("Starting Owner session...")
        context, page = get_clean_page()
        
        page.goto(f"{base_url}/login")
        page.wait_for_timeout(2000)
        print("Logging in as Owner...")
        page.fill("#email", "owner@greenthumb.com")
        page.fill("#password", "OwnerSecure123!")
        page.click("button[type='submit']")
        page.wait_for_url(f"{base_url}/owner/dashboard")
        page.wait_for_timeout(2000)
        
        # 11.8 Owner Page
        print("Capturing Owner Dashboard...")
        page.screenshot(path=os.path.join(output_dir, "11_8_owner_dashboard.png"))
        
        # 11.9 Wallet Page (tab in Owner Dashboard)
        print("Capturing Owner Wallet Tab...")
        wallet_btn = page.locator('button.admin-btn[data-section="wallet"]')
        if wallet_btn.is_visible():
            wallet_btn.click()
            page.wait_for_timeout(2000)
            page.screenshot(path=os.path.join(output_dir, "11_9_owner_wallet.png"))
        else:
            wallet_btn_alt = page.locator('button[data-ct-tab="wallet"]')
            if wallet_btn_alt.is_visible():
                wallet_btn_alt.click()
                page.wait_for_timeout(2000)
            page.screenshot(path=os.path.join(output_dir, "11_9_owner_wallet.png"))
            
        context.close()

        # --- PERSONA 3: Admin ---
        print("Starting Admin session...")
        context, page = get_clean_page()
        
        page.goto(f"{base_url}/login")
        page.wait_for_timeout(2000)
        print("Logging in as Admin...")
        page.fill("#email", "admin@plantcare.com")
        page.fill("#password", "AdminSecure123!")
        page.click("button[type='submit']")
        page.wait_for_url(f"{base_url}/admin/dashboard")
        page.wait_for_timeout(2000)
        
        # 11.10 Admin Page
        print("Capturing Admin Dashboard...")
        page.screenshot(path=os.path.join(output_dir, "11_10_admin_dashboard.png"))
        
        context.close()
        
        print("All screenshots captured successfully!")
        browser.close()

if __name__ == "__main__":
    take_screenshots()
