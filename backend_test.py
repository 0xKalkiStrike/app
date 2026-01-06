import requests
import sys
import json
from datetime import datetime
import time

class WebWatchdogAPITester:
    def __init__(self, base_url="https://web-watchdog.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.user_data = None
        self.tests_run = 0
        self.tests_passed = 0
        self.created_website_id = None
        self.created_group_id = None
        self.created_alert_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json() if response.text else {}
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")
                return False, {}

        except requests.exceptions.Timeout:
            print(f"❌ Failed - Request timeout (30s)")
            return False, {}
        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_user_registration(self):
        """Test user registration"""
        test_email = f"test_user_{int(time.time())}@example.com"
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={
                "email": test_email,
                "password": "TestPass123!",
                "name": "Test User",
                "role": "admin"
            }
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_data = response.get('user', {})
            print(f"   Registered user: {test_email}")
            return True
        return False

    def test_user_login(self):
        """Test user login with existing user"""
        if not self.user_data:
            return False
        
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data={
                "email": self.user_data['email'],
                "password": "TestPass123!"
            }
        )
        if success and 'access_token' in response:
            self.token = response['access_token']
            return True
        return False

    def test_get_current_user(self):
        """Test getting current user info"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        return success

    def test_create_website(self):
        """Test creating a website"""
        success, response = self.run_test(
            "Create Website",
            "POST",
            "websites",
            200,
            data={
                "name": "Test Website",
                "url": "https://httpbin.org/status/200"
            }
        )
        if success and 'website_id' in response:
            self.created_website_id = response['website_id']
            print(f"   Created website ID: {self.created_website_id}")
            return True
        return False

    def test_get_websites(self):
        """Test getting websites list"""
        success, response = self.run_test(
            "Get Websites",
            "GET",
            "websites",
            200
        )
        if success and isinstance(response, list):
            print(f"   Found {len(response)} websites")
            return True
        return False

    def test_get_website_details(self):
        """Test getting specific website details"""
        if not self.created_website_id:
            print("❌ Skipped - No website ID available")
            return False
        
        success, response = self.run_test(
            "Get Website Details",
            "GET",
            f"websites/{self.created_website_id}",
            200
        )
        return success

    def test_manual_website_check(self):
        """Test manual website check"""
        if not self.created_website_id:
            print("❌ Skipped - No website ID available")
            return False
        
        success, response = self.run_test(
            "Manual Website Check",
            "POST",
            f"websites/{self.created_website_id}/check",
            200
        )
        if success:
            print("   Check initiated, waiting 5 seconds...")
            time.sleep(5)
        return success

    def test_get_website_checks(self):
        """Test getting website check history"""
        if not self.created_website_id:
            print("❌ Skipped - No website ID available")
            return False
        
        success, response = self.run_test(
            "Get Website Checks",
            "GET",
            f"websites/{self.created_website_id}/checks",
            200
        )
        if success and isinstance(response, list):
            print(f"   Found {len(response)} check records")
            return True
        return False

    def test_create_group(self):
        """Test creating a group"""
        website_ids = [self.created_website_id] if self.created_website_id else []
        success, response = self.run_test(
            "Create Group",
            "POST",
            "groups",
            200,
            data={
                "name": "Test Group",
                "website_ids": website_ids,
                "member_emails": ["test@example.com", "member@example.com"]
            }
        )
        if success and 'group_id' in response:
            self.created_group_id = response['group_id']
            print(f"   Created group ID: {self.created_group_id}")
            return True
        return False

    def test_get_groups(self):
        """Test getting groups list"""
        success, response = self.run_test(
            "Get Groups",
            "GET",
            "groups",
            200
        )
        if success and isinstance(response, list):
            print(f"   Found {len(response)} groups")
            return True
        return False

    def test_get_group_details(self):
        """Test getting specific group details"""
        if not self.created_group_id:
            print("❌ Skipped - No group ID available")
            return False
        
        success, response = self.run_test(
            "Get Group Details",
            "GET",
            f"groups/{self.created_group_id}",
            200
        )
        return success

    def test_update_group(self):
        """Test updating a group"""
        if not self.created_group_id:
            print("❌ Skipped - No group ID available")
            return False
        
        success, response = self.run_test(
            "Update Group",
            "PUT",
            f"groups/{self.created_group_id}",
            200,
            data={
                "name": "Updated Test Group",
                "website_ids": [self.created_website_id] if self.created_website_id else [],
                "member_emails": ["updated@example.com"]
            }
        )
        return success

    def test_get_alerts(self):
        """Test getting alerts"""
        success, response = self.run_test(
            "Get Alerts",
            "GET",
            "alerts",
            200
        )
        if success and isinstance(response, list):
            print(f"   Found {len(response)} alerts")
            if response:
                self.created_alert_id = response[0].get('alert_id')
            return True
        return False

    def test_resolve_alert(self):
        """Test resolving an alert"""
        if not self.created_alert_id:
            print("❌ Skipped - No alert ID available")
            return False
        
        success, response = self.run_test(
            "Resolve Alert",
            "PATCH",
            f"alerts/{self.created_alert_id}/resolve",
            200
        )
        return success

    def test_dashboard_stats(self):
        """Test getting dashboard statistics"""
        success, response = self.run_test(
            "Dashboard Stats",
            "GET",
            "stats/dashboard",
            200
        )
        if success and isinstance(response, dict):
            expected_keys = ['total_websites', 'online', 'offline', 'warning', 'unresolved_alerts']
            has_all_keys = all(key in response for key in expected_keys)
            if has_all_keys:
                print(f"   Stats: {response}")
                return True
            else:
                print(f"   Missing keys in response: {response}")
        return False

    def test_delete_website(self):
        """Test deleting a website"""
        if not self.created_website_id:
            print("❌ Skipped - No website ID available")
            return False
        
        success, response = self.run_test(
            "Delete Website",
            "DELETE",
            f"websites/{self.created_website_id}",
            200
        )
        return success

    def test_delete_group(self):
        """Test deleting a group"""
        if not self.created_group_id:
            print("❌ Skipped - No group ID available")
            return False
        
        success, response = self.run_test(
            "Delete Group",
            "DELETE",
            f"groups/{self.created_group_id}",
            200
        )
        return success

def main():
    print("🚀 Starting Web Watchdog API Tests...")
    print("=" * 60)
    
    tester = WebWatchdogAPITester()
    
    # Authentication Tests
    print("\n📋 AUTHENTICATION TESTS")
    print("-" * 30)
    if not tester.test_user_registration():
        print("❌ Registration failed, stopping tests")
        return 1
    
    tester.test_user_login()
    tester.test_get_current_user()
    
    # Website Management Tests
    print("\n🌐 WEBSITE MANAGEMENT TESTS")
    print("-" * 30)
    tester.test_create_website()
    tester.test_get_websites()
    tester.test_get_website_details()
    tester.test_manual_website_check()
    tester.test_get_website_checks()
    
    # Group Management Tests
    print("\n👥 GROUP MANAGEMENT TESTS")
    print("-" * 30)
    tester.test_create_group()
    tester.test_get_groups()
    tester.test_get_group_details()
    tester.test_update_group()
    
    # Alert Management Tests
    print("\n🚨 ALERT MANAGEMENT TESTS")
    print("-" * 30)
    tester.test_get_alerts()
    tester.test_resolve_alert()
    
    # Dashboard Tests
    print("\n📊 DASHBOARD TESTS")
    print("-" * 30)
    tester.test_dashboard_stats()
    
    # Cleanup Tests
    print("\n🧹 CLEANUP TESTS")
    print("-" * 30)
    tester.test_delete_website()
    tester.test_delete_group()
    
    # Print Results
    print("\n" + "=" * 60)
    print(f"📊 FINAL RESULTS")
    print(f"Tests passed: {tester.tests_passed}/{tester.tests_run}")
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"Success rate: {success_rate:.1f}%")
    
    if success_rate >= 80:
        print("✅ Backend API tests mostly successful!")
        return 0
    else:
        print("❌ Backend API tests failed - too many failures")
        return 1

if __name__ == "__main__":
    sys.exit(main())