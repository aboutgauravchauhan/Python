import requests
import sys
import json
from datetime import datetime, timedelta

class MiniERPTester:
    def __init__(self, base_url="https://mini-erp-2.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.test_data = {}
        self.inventory_flow_results = {}

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json()
                except:
                    return success, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Response: {response.text}")

            return success, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_basic_endpoints(self):
        """Test basic API endpoints"""
        print("\n=== TESTING BASIC ENDPOINTS ===")
        
        # Test root endpoint
        success, _ = self.run_test("Root API", "GET", "", 200)
        
        # Test master data endpoints
        success, customers = self.run_test("Get Customers", "GET", "customers", 200)
        if success and customers:
            self.test_data['customers'] = customers
            print(f"   Found {len(customers)} customers")
        
        success, vendors = self.run_test("Get Vendors", "GET", "vendors", 200)
        if success and vendors:
            self.test_data['vendors'] = vendors
            print(f"   Found {len(vendors)} vendors")
        
        success, items = self.run_test("Get Items", "GET", "items", 200)
        if success and items:
            self.test_data['items'] = items
            fg_items = [i for i in items if i.get('category') == 'FG']
            rm_items = [i for i in items if i.get('category') == 'RM']
            sfg_items = [i for i in items if i.get('category') == 'SFG']
            print(f"   Found {len(items)} items: {len(fg_items)} FG, {len(sfg_items)} SFG, {len(rm_items)} RM")
        
        success, boms = self.run_test("Get BOMs", "GET", "boms", 200)
        if success and boms:
            self.test_data['boms'] = boms
            print(f"   Found {len(boms)} BOM entries")
        
        success, machines = self.run_test("Get Machines", "GET", "machines", 200)
        if success and machines:
            self.test_data['machines'] = machines
            print(f"   Found {len(machines)} machines")
        
        success, skills = self.run_test("Get Skills", "GET", "skills", 200)
        if success and skills:
            self.test_data['skills'] = skills
            print(f"   Found {len(skills)} skills")

    def test_dashboard_kpis(self):
        """Test dashboard KPIs"""
        print("\n=== TESTING DASHBOARD KPIs ===")
        
        success, kpis = self.run_test("Dashboard KPIs", "GET", "dashboard/kpis", 200)
        if success and kpis:
            print(f"   KPIs: {json.dumps(kpis, indent=2)}")
            
            # Verify expected seeded data
            expected_fg = 2
            expected_sfg = 3
            expected_rm = 4
            
            if kpis.get('fg_items') == expected_fg:
                print(f"✅ FG items count correct: {expected_fg}")
            else:
                print(f"❌ FG items count incorrect: expected {expected_fg}, got {kpis.get('fg_items')}")
            
            if kpis.get('sfg_items') == expected_sfg:
                print(f"✅ SFG items count correct: {expected_sfg}")
            else:
                print(f"❌ SFG items count incorrect: expected {expected_sfg}, got {kpis.get('sfg_items')}")
            
            if kpis.get('rm_items') == expected_rm:
                print(f"✅ RM items count correct: {expected_rm}")
            else:
                print(f"❌ RM items count incorrect: expected {expected_rm}, got {kpis.get('rm_items')}")

    def test_schedule_workflow(self):
        """Test complete schedule workflow"""
        print("\n=== TESTING SCHEDULE WORKFLOW ===")
        
        if not self.test_data.get('customers') or not self.test_data.get('items'):
            print("❌ Cannot test workflow - missing master data")
            return
        
        # Get FG items and customers
        fg_items = [i for i in self.test_data['items'] if i.get('category') == 'FG']
        customers = self.test_data['customers']
        
        if not fg_items or not customers:
            print("❌ Cannot test workflow - no FG items or customers")
            return
        
        # Create test schedule
        next_month = (datetime.now() + timedelta(days=30)).strftime('%Y-%m')
        test_schedule = [{
            "customer_id": customers[0]['id'],
            "item_id": fg_items[0]['id'],
            "month_year": next_month,
            "qty": 100
        }]
        
        # Upload schedule
        success, upload_result = self.run_test(
            "Upload Schedule", 
            "POST", 
            "schedule/upload", 
            200, 
            test_schedule
        )
        
        if success and upload_result:
            print(f"   Upload result: {upload_result}")
        
        # Check monthly schedules
        success, monthly = self.run_test("Get Monthly Schedules", "GET", "schedule/monthly", 200)
        if success and monthly:
            print(f"   Found {len(monthly)} monthly schedules")
        
        # Check daily demands
        success, daily = self.run_test("Get Daily Demands", "GET", "schedule/daily", 200)
        if success and daily:
            print(f"   Found {len(daily)} daily demands")

    def test_mrp_workflow(self):
        """Test MRP workflow"""
        print("\n=== TESTING MRP WORKFLOW ===")
        
        # Run MRP
        success, mrp_result = self.run_test("Run MRP", "POST", "mrp/run", 200)
        if success and mrp_result:
            print(f"   MRP result: {mrp_result}")
        
        # Get MRP requirements
        success, requirements = self.run_test("Get MRP Requirements", "GET", "mrp/requirements", 200)
        if success and requirements:
            print(f"   Found {len(requirements)} MRP requirements")
            
            # Check levels
            levels = set(req.get('level', 0) for req in requirements)
            print(f"   BOM levels found: {sorted(levels)}")

    def test_procurement_workflow(self):
        """Test procurement workflow"""
        print("\n=== TESTING PROCUREMENT WORKFLOW ===")
        
        # Generate POs
        success, po_result = self.run_test("Generate POs", "POST", "procurement/generate-pos", 200)
        if success and po_result:
            print(f"   PO generation result: {po_result}")
        
        # Get POs
        success, pos = self.run_test("Get Purchase Orders", "GET", "procurement/pos", 200)
        if success and pos:
            print(f"   Found {len(pos)} purchase orders")
            
            # Check SOB allocation
            for po in pos[:3]:  # Show first 3
                print(f"   PO {po.get('po_number')}: {po.get('qty')} units, SOB: {po.get('sob_tag')}")

    def test_production_workflow(self):
        """Test production workflow"""
        print("\n=== TESTING PRODUCTION WORKFLOW ===")
        
        # Plan production
        success, prod_result = self.run_test("Plan Production", "POST", "production/plan", 200)
        if success and prod_result:
            print(f"   Production planning result: {prod_result}")
        
        # Get work orders
        success, wos = self.run_test("Get Production Orders", "GET", "production/orders", 200)
        if success and wos:
            print(f"   Found {len(wos)} work orders")
            
            # Check machine assignments
            for wo in wos[:3]:  # Show first 3
                print(f"   WO {wo.get('wo_number')}: {wo.get('plan_qty')} units, Machine: {wo.get('machine_id')}")

def main():
    print("🚀 Starting Mini-ERP Backend API Testing")
    print("=" * 50)
    
    tester = MiniERPTester()
    
    # Run all tests
    tester.test_basic_endpoints()
    tester.test_dashboard_kpis()
    tester.test_schedule_workflow()
    tester.test_mrp_workflow()
    tester.test_procurement_workflow()
    tester.test_production_workflow()
    
    # Final results
    print(f"\n📊 FINAL RESULTS")
    print(f"Tests passed: {tester.tests_passed}/{tester.tests_run}")
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"Success rate: {success_rate:.1f}%")
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())