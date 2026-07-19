#!/usr/bin/env python3
"""
API Endpoint Testing Script
Tests all major API endpoints to ensure they work correctly
"""
import requests
import json
import sys
from typing import Dict, Any

class APITester:
    def __init__(self, base_url: str = "http://localhost:5000"):
        self.base_url = base_url
        self.session = requests.Session()
        self.csrf_token = None
        
    def test_health_endpoint(self) -> bool:
        """Test health check endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/health")
            if response.status_code == 200:
                data = response.json()
                print(f"✅ Health Check: {data.get('message', 'OK')}")
                return True
            else:
                print(f"❌ Health Check Failed: {response.status_code}")
                return False
        except Exception as e:
            print(f"❌ Health Check Error: {e}")
            return False
    
    def get_csrf_token(self) -> bool:
        """Get CSRF token for authenticated requests"""
        try:
            # First get CSRF token
            response = self.session.get(f"{self.base_url}/api/csrf-token")
            
            if response.status_code == 200:
                data = response.json()
                # APIResponse format: { success, message, data: { csrf_token } }
                payload = data.get('data') or {}
                if data.get('success') is True and 'csrf_token' in payload:
                    self.csrf_token = payload['csrf_token']
                    print("✅ CSRF Token obtained successfully")
                    return True
            
            print("❌ Failed to get CSRF token")
            return False
            
        except Exception as e:
            print(f"❌ CSRF Token Error: {e}")
            return False
    
    def test_nurseries_endpoint(self) -> bool:
        """Test nurseries API endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/api/nurseries")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    nurseries = data.get('data', [])
                    print(f"✅ Nurseries API: Found {len(nurseries)} nurseries")
                    return True
                else:
                    print(f"❌ Nurseries API: {data.get('error', 'Unknown error')}")
                    return False
            else:
                print(f"❌ Nurseries API Failed: {response.status_code}")
                return False
        except Exception as e:
            print(f"❌ Nurseries API Error: {e}")
            return False
    
    def test_plants_endpoint(self) -> bool:
        """Test plants API endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/api/plants")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    plants = data.get('data', [])
                    print(f"✅ Plants API: Found {len(plants)} plants")
                    return True
                else:
                    print(f"❌ Plants API: {data.get('error', 'Unknown error')}")
                    return False
            else:
                print(f"❌ Plants API Failed: {response.status_code}")
                return False
        except Exception as e:
            print(f"❌ Plants API Error: {e}")
            return False
    
    def test_orders_endpoint(self) -> bool:
        """Test orders API endpoint (requires authentication)"""
        try:
            headers = {}
            if self.csrf_token:
                headers['X-CSRF-Token'] = self.csrf_token
            
            response = self.session.get(f"{self.base_url}/api/orders", headers=headers)
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    orders = data.get('data', [])
                    print(f"✅ Orders API: Found {len(orders)} orders")
                    return True
                else:
                    print(f"❌ Orders API: {data.get('error', 'Unknown error')}")
                    return False
            elif response.status_code == 401:
                print("⚠️ Orders API: Authentication required (expected)")
                return True
            else:
                print(f"❌ Orders API Failed: {response.status_code}")
                return False
        except Exception as e:
            print(f"❌ Orders API Error: {e}")
            return False
    
    def test_frontend_pages(self) -> bool:
        """Test that frontend pages load correctly"""
        pages = [
            ('/', 'Home Page'),
            ('/login', 'Login Page'),
            ('/register', 'Register Page')
        ]
        
        all_passed = True
        
        for path, name in pages:
            try:
                response = self.session.get(f"{self.base_url}{path}")
                if response.status_code == 200:
                    print(f"✅ {name}: Loaded successfully")
                else:
                    print(f"❌ {name}: Failed to load ({response.status_code})")
                    all_passed = False
            except Exception as e:
                print(f"❌ {name}: Error loading ({e})")
                all_passed = False
        
        return all_passed
    
    def run_all_tests(self) -> bool:
        """Run all API tests"""
        print("🧪 Starting API Endpoint Tests...")
        print("=" * 50)
        
        tests = [
            ("Health Check", self.test_health_endpoint),
            ("Frontend Pages", self.test_frontend_pages),
            ("CSRF Token", self.get_csrf_token),
            ("Nurseries API", self.test_nurseries_endpoint),
            ("Plants API", self.test_plants_endpoint),
            ("Orders API", self.test_orders_endpoint),
        ]
        
        passed = 0
        total = len(tests)
        
        for test_name, test_func in tests:
            print(f"\n🔍 Testing {test_name}...")
            if test_func():
                passed += 1
            else:
                print(f"   ⚠️ {test_name} test failed")
        
        print("\n" + "=" * 50)
        print(f"📊 Test Results: {passed}/{total} tests passed")
        
        if passed == total:
            print("🎉 All tests passed! Application is working correctly.")
            return True
        else:
            print("⚠️ Some tests failed. Check the application configuration.")
            return False

def main():
    """Main function to run tests"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Test API endpoints')
    parser.add_argument('--url', default='http://localhost:5000', 
                       help='Base URL for the application (default: http://localhost:5000)')
    
    args = parser.parse_args()
    
    tester = APITester(args.url)
    success = tester.run_all_tests()
    
    sys.exit(0 if success else 1)

if __name__ == "__main__":
    main()