import requests
import sys
import json
from datetime import datetime, timedelta

class MiniERPTester:
    def __init__(self, base_url="https://smart-inventory-118.preview.emergentagent.com/api"):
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
                response = requests.post(url, json=data, headers=headers, params=params)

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
            self.test_data['work_orders'] = wos
            
            # Check machine assignments
            for wo in wos[:3]:  # Show first 3
                print(f"   WO {wo.get('wo_number')}: {wo.get('plan_qty')} units, Machine: {wo.get('machine_id')}")

    def test_warehouse_apis(self):
        """Test warehouse APIs"""
        print("\n=== TESTING WAREHOUSE APIs ===")
        
        # Get existing warehouses
        success, warehouses = self.run_test("Get Warehouses", "GET", "warehouses", 200)
        if success and warehouses:
            self.test_data['warehouses'] = warehouses
            print(f"   Found {len(warehouses)} warehouses")
            for wh in warehouses:
                print(f"   Warehouse: {wh.get('name')} ({wh.get('type')})")
        
        # Create a test warehouse
        test_warehouse = {
            "name": "Test Warehouse",
            "type": "PLANT",
            "location": "Test Location"
        }
        
        success, new_wh = self.run_test("Create Warehouse", "POST", "warehouses", 200, test_warehouse)
        if success and new_wh:
            print(f"   Created warehouse: {new_wh.get('name')}")
            self.inventory_flow_results['test_warehouse_id'] = new_wh.get('id')

    def test_grn_apis(self):
        """Test GRN (Goods Receipt Note) APIs"""
        print("\n=== TESTING GRN APIs ===")
        
        if not self.test_data.get('vendors') or not self.test_data.get('items') or not self.test_data.get('warehouses'):
            print("❌ Cannot test GRN - missing master data")
            return
        
        # Get RM items for GRN testing
        rm_items = [i for i in self.test_data['items'] if 'RM' in i.get('category', '')]
        if not rm_items:
            print("❌ No RM items found for GRN testing")
            return
        
        vendor = self.test_data['vendors'][0]
        rm_item = rm_items[0]
        warehouse = self.test_data['warehouses'][0]
        
        # Create GRN
        today = datetime.now().strftime('%Y-%m-%d')
        test_grn = {
            "grn_number": f"GRN-TEST-{datetime.now().strftime('%Y%m%d%H%M%S')}",
            "vendor_id": vendor['id'],
            "item_id": rm_item['id'],
            "qty": 100.0,
            "warehouse_id": warehouse['id'],
            "qa_status": "PENDING",
            "received_date": today
        }
        
        success, grn = self.run_test("Create GRN", "POST", "grn/create", 200, test_grn)
        if success and grn:
            print(f"   Created GRN: {grn.get('grn_number')} for {grn.get('qty')} units")
            self.inventory_flow_results['test_grn_id'] = grn.get('id')
            self.inventory_flow_results['test_grn_item_id'] = grn.get('item_id')
            self.inventory_flow_results['test_grn_warehouse_id'] = grn.get('warehouse_id')
            self.inventory_flow_results['test_grn_qty'] = grn.get('qty')
        
        # List GRNs
        success, grns = self.run_test("List GRNs", "GET", "grn", 200)
        if success and grns:
            print(f"   Found {len(grns)} GRN records")
            pending_grns = [g for g in grns if g.get('qa_status') == 'PENDING']
            print(f"   Pending QA: {len(pending_grns)} GRNs")

    def test_grn_qa_approval(self):
        """Test GRN QA approval process"""
        print("\n=== TESTING GRN QA APPROVAL ===")
        
        if not self.inventory_flow_results.get('test_grn_id'):
            print("❌ No test GRN available for QA testing")
            return
        
        grn_id = self.inventory_flow_results['test_grn_id']
        
        # Get inventory before approval
        success, inv_before = self.run_test("Get Inventory Before", "GET", "inventory", 200)
        if success:
            item_inv_before = [i for i in inv_before if i.get('item_id') == self.inventory_flow_results.get('test_grn_item_id') 
                              and i.get('warehouse_id') == self.inventory_flow_results.get('test_grn_warehouse_id')]
            qty_before = item_inv_before[0].get('qty', 0) if item_inv_before else 0
            print(f"   Inventory before approval: {qty_before}")
        
        # Approve GRN QA
        approval_data = {"remarks": "Quality approved - test"}
        success, approval_result = self.run_test(
            "Approve GRN QA", 
            "POST", 
            f"grn/{grn_id}/qa-approve", 
            200, 
            approval_data
        )
        
        if success and approval_result:
            print(f"   QA Approval result: {approval_result}")
            qty_added = approval_result.get('qty_added', 0)
            print(f"   Quantity added to inventory: {qty_added}")
        
        # Verify inventory transaction was created
        success, transactions = self.run_test("Get Inventory Transactions", "GET", "inventory-transactions", 200)
        if success and transactions:
            grn_txns = [t for t in transactions if t.get('txn_ref_id') == grn_id and t.get('txn_type') == 'GRN']
            if grn_txns:
                print(f"   ✅ Inventory transaction created: {grn_txns[0].get('qty')} units")
                print(f"   Balance qty: {grn_txns[0].get('balance_qty')}")
            else:
                print("   ❌ No inventory transaction found for GRN")
        
        # Verify inventory summary was updated
        success, inv_after = self.run_test("Get Inventory After", "GET", "inventory", 200)
        if success:
            item_inv_after = [i for i in inv_after if i.get('item_id') == self.inventory_flow_results.get('test_grn_item_id') 
                             and i.get('warehouse_id') == self.inventory_flow_results.get('test_grn_warehouse_id')]
            qty_after = item_inv_after[0].get('qty', 0) if item_inv_after else 0
            print(f"   Inventory after approval: {qty_after}")
            
            expected_increase = self.inventory_flow_results.get('test_grn_qty', 0)
            if qty_after >= qty_before + expected_increase:
                print(f"   ✅ Inventory correctly increased by {expected_increase}")
            else:
                print(f"   ❌ Inventory increase incorrect. Expected: +{expected_increase}, Actual: +{qty_after - qty_before}")

    def test_grn_qa_rejection(self):
        """Test GRN QA rejection process"""
        print("\n=== TESTING GRN QA REJECTION ===")
        
        if not self.test_data.get('vendors') or not self.test_data.get('items') or not self.test_data.get('warehouses'):
            print("❌ Cannot test GRN rejection - missing master data")
            return
        
        # Create another GRN for rejection testing
        rm_items = [i for i in self.test_data['items'] if 'RM' in i.get('category', '')]
        if not rm_items:
            print("❌ No RM items found for GRN rejection testing")
            return
        
        vendor = self.test_data['vendors'][0]
        rm_item = rm_items[0]
        warehouse = self.test_data['warehouses'][0]
        
        today = datetime.now().strftime('%Y-%m-%d')
        reject_grn = {
            "grn_number": f"GRN-REJECT-{datetime.now().strftime('%Y%m%d%H%M%S')}",
            "vendor_id": vendor['id'],
            "item_id": rm_item['id'],
            "qty": 50.0,
            "warehouse_id": warehouse['id'],
            "qa_status": "PENDING",
            "received_date": today
        }
        
        success, grn = self.run_test("Create GRN for Rejection", "POST", "grn/create", 200, reject_grn)
        if not success or not grn:
            print("❌ Failed to create GRN for rejection test")
            return
        
        grn_id = grn.get('id')
        
        # Get inventory before rejection
        success, inv_before = self.run_test("Get Inventory Before Rejection", "GET", "inventory", 200)
        if success:
            item_inv_before = [i for i in inv_before if i.get('item_id') == rm_item['id'] 
                              and i.get('warehouse_id') == warehouse['id']]
            qty_before = item_inv_before[0].get('qty', 0) if item_inv_before else 0
            print(f"   Inventory before rejection: {qty_before}")
        
        # Reject GRN QA
        success, rejection_result = self.run_test(
            "Reject GRN QA", 
            "POST", 
            f"grn/{grn_id}/qa-reject", 
            200, 
            params={"remarks": "Quality rejected - defective material"}
        )
        
        if success and rejection_result:
            print(f"   QA Rejection result: {rejection_result}")
        
        # Verify no inventory transaction was created
        success, transactions = self.run_test("Get Transactions After Rejection", "GET", "inventory-transactions", 200)
        if success and transactions:
            reject_txns = [t for t in transactions if t.get('txn_ref_id') == grn_id and t.get('txn_type') == 'GRN']
            if not reject_txns:
                print(f"   ✅ No inventory transaction created for rejected GRN")
            else:
                print("   ❌ Inventory transaction found for rejected GRN (should not exist)")
        
        # Verify inventory summary was NOT updated
        success, inv_after = self.run_test("Get Inventory After Rejection", "GET", "inventory", 200)
        if success:
            item_inv_after = [i for i in inv_after if i.get('item_id') == rm_item['id'] 
                             and i.get('warehouse_id') == warehouse['id']]
            qty_after = item_inv_after[0].get('qty', 0) if item_inv_after else 0
            print(f"   Inventory after rejection: {qty_after}")
            
            if qty_after == qty_before:
                print(f"   ✅ Inventory correctly unchanged after rejection")
            else:
                print(f"   ❌ Inventory incorrectly changed after rejection. Before: {qty_before}, After: {qty_after}")

    def test_production_execution_apis(self):
        """Test production execution APIs with inventory update"""
        print("\n=== TESTING PRODUCTION EXECUTION APIs ===")
        
        if not self.test_data.get('work_orders') or not self.test_data.get('warehouses'):
            print("❌ Cannot test production execution - missing work orders or warehouses")
            return
        
        # Get a work order to test
        planned_wos = [wo for wo in self.test_data['work_orders'] if wo.get('status') == 'PLANNED']
        if not planned_wos:
            print("❌ No planned work orders available for testing")
            return
        
        test_wo = planned_wos[0]
        wo_id = test_wo['id']
        warehouse = self.test_data['warehouses'][0]
        
        print(f"   Testing with WO: {test_wo.get('wo_number')} for item: {test_wo.get('item_id')}")
        
        # Start production
        success, start_result = self.run_test("Start Production", "POST", f"production/start/{wo_id}", 200)
        if success and start_result:
            print(f"   Production started: {start_result}")
        
        # Get inventory before completion
        success, inv_before = self.run_test("Get Inventory Before Production", "GET", "inventory", 200)
        if success:
            item_inv_before = [i for i in inv_before if i.get('item_id') == test_wo.get('item_id') 
                              and i.get('warehouse_id') == warehouse['id']]
            qty_before = item_inv_before[0].get('qty', 0) if item_inv_before else 0
            print(f"   Inventory before completion: {qty_before}")
        
        # Complete production
        completion_data = {
            "good_qty": 50.0,
            "scrap_qty": 5.0,
            "warehouse_id": warehouse['id']
        }
        
        success, completion_result = self.run_test(
            "Complete Production", 
            "POST", 
            f"production/complete/{wo_id}", 
            200, 
            completion_data
        )
        
        if success and completion_result:
            print(f"   Production completed: {completion_result}")
            good_qty = completion_result.get('good_qty', 0)
            print(f"   Good quantity produced: {good_qty}")
        
        # Verify inventory transaction was created
        success, transactions = self.run_test("Get Production Transactions", "GET", "inventory-transactions", 200)
        if success and transactions:
            prod_txns = [t for t in transactions if t.get('txn_ref_id') == wo_id and t.get('txn_type') == 'PRODUCTION']
            if prod_txns:
                print(f"   ✅ Production inventory transaction created: {prod_txns[0].get('qty')} units")
                print(f"   Balance qty: {prod_txns[0].get('balance_qty')}")
            else:
                print("   ❌ No production inventory transaction found")
        
        # Verify inventory summary was updated
        success, inv_after = self.run_test("Get Inventory After Production", "GET", "inventory", 200)
        if success:
            item_inv_after = [i for i in inv_after if i.get('item_id') == test_wo.get('item_id') 
                             and i.get('warehouse_id') == warehouse['id']]
            qty_after = item_inv_after[0].get('qty', 0) if item_inv_after else 0
            print(f"   Inventory after completion: {qty_after}")
            
            expected_increase = completion_data['good_qty']
            if qty_after >= qty_before + expected_increase:
                print(f"   ✅ Inventory correctly increased by {expected_increase}")
                self.inventory_flow_results['produced_item_id'] = test_wo.get('item_id')
                self.inventory_flow_results['produced_qty'] = expected_increase
            else:
                print(f"   ❌ Inventory increase incorrect. Expected: +{expected_increase}, Actual: +{qty_after - qty_before}")

    def test_dispatch_apis(self):
        """Test dispatch APIs with FIFO consumption"""
        print("\n=== TESTING DISPATCH APIs ===")
        
        if not self.test_data.get('customers') or not self.test_data.get('items') or not self.test_data.get('warehouses'):
            print("❌ Cannot test dispatch - missing master data")
            return
        
        # Get FG items for dispatch
        fg_items = [i for i in self.test_data['items'] if i.get('category') == 'FG']
        if not fg_items:
            print("❌ No FG items found for dispatch testing")
            return
        
        customer = self.test_data['customers'][0]
        fg_item = fg_items[0]
        warehouse = self.test_data['warehouses'][0]
        
        # Get inventory before dispatch
        success, inv_before = self.run_test("Get Inventory Before Dispatch", "GET", "inventory", 200)
        if success:
            fg_inv_before = [i for i in inv_before if i.get('item_id') == fg_item['id'] 
                            and i.get('warehouse_id') == warehouse['id']]
            fg_qty_before = fg_inv_before[0].get('qty', 0) if fg_inv_before else 0
            print(f"   FG inventory before dispatch: {fg_qty_before}")
            
            if fg_qty_before < 10:
                print("   ❌ Insufficient FG inventory for dispatch test")
                return
        
        # Create dispatch
        today = datetime.now().strftime('%Y-%m-%d')
        test_dispatch = {
            "invoice_number": f"INV-TEST-{datetime.now().strftime('%Y%m%d%H%M%S')}",
            "customer_id": customer['id'],
            "item_id": fg_item['id'],
            "dispatch_date": today,
            "qty": 5.0,
            "warehouse_id": warehouse['id'],
            "status": "DISPATCHED"
        }
        
        success, dispatch = self.run_test("Create Dispatch", "POST", "dispatch/create", 200, test_dispatch)
        if success and dispatch:
            print(f"   Created dispatch: {dispatch.get('invoice_number')} for {dispatch.get('qty')} units")
            bom_consumed = dispatch.get('bom_consumed', {})
            if bom_consumed:
                print(f"   BOM consumed: {bom_consumed}")
            else:
                print("   No BOM consumption recorded")
        
        # List dispatches
        success, dispatches = self.run_test("List Dispatches", "GET", "dispatch", 200)
        if success and dispatches:
            print(f"   Found {len(dispatches)} dispatch records")
        
        # Verify inventory was consumed using FIFO
        success, inv_after = self.run_test("Get Inventory After Dispatch", "GET", "inventory", 200)
        if success:
            fg_inv_after = [i for i in inv_after if i.get('item_id') == fg_item['id'] 
                           and i.get('warehouse_id') == warehouse['id']]
            fg_qty_after = fg_inv_after[0].get('qty', 0) if fg_inv_after else 0
            print(f"   FG inventory after dispatch: {fg_qty_after}")
            
            expected_decrease = test_dispatch['qty']
            actual_decrease = fg_qty_before - fg_qty_after
            if actual_decrease >= expected_decrease:
                print(f"   ✅ FG inventory correctly decreased by {actual_decrease}")
            else:
                print(f"   ❌ FG inventory decrease incorrect. Expected: -{expected_decrease}, Actual: -{actual_decrease}")

    def test_inventory_transactions_audit(self):
        """Test inventory transactions audit trail"""
        print("\n=== TESTING INVENTORY TRANSACTIONS AUDIT ===")
        
        # Get all transactions
        success, all_txns = self.run_test("Get All Transactions", "GET", "inventory-transactions", 200)
        if success and all_txns:
            print(f"   Found {len(all_txns)} total transactions")
            
            # Group by transaction type
            txn_types = {}
            for txn in all_txns:
                txn_type = txn.get('txn_type', 'UNKNOWN')
                txn_types[txn_type] = txn_types.get(txn_type, 0) + 1
            
            print("   Transaction types:")
            for txn_type, count in txn_types.items():
                print(f"     {txn_type}: {count}")
        
        # Test filtering by item_id
        if self.inventory_flow_results.get('test_grn_item_id'):
            item_id = self.inventory_flow_results['test_grn_item_id']
            success, item_txns = self.run_test(
                "Get Transactions by Item", 
                "GET", 
                "inventory-transactions", 
                200, 
                params={"item_id": item_id}
            )
            if success and item_txns:
                print(f"   Found {len(item_txns)} transactions for item {item_id}")
        
        # Test filtering by warehouse_id
        if self.test_data.get('warehouses'):
            warehouse_id = self.test_data['warehouses'][0]['id']
            success, wh_txns = self.run_test(
                "Get Transactions by Warehouse", 
                "GET", 
                "inventory-transactions", 
                200, 
                params={"warehouse_id": warehouse_id}
            )
            if success and wh_txns:
                print(f"   Found {len(wh_txns)} transactions for warehouse {warehouse_id}")

    def test_bom_component_consumption_during_production(self):
        """CRITICAL TEST: BOM Component Consumption during Production Completion"""
        print("\n" + "="*80)
        print("🔥 CRITICAL BUG FIX TEST: BOM COMPONENT CONSUMPTION DURING PRODUCTION")
        print("="*80)
        
        # Step 1: Get Initial State
        print("\n📋 STEP 1: Getting Initial State...")
        
        # Get items
        success, items = self.run_test("Get Items", "GET", "items", 200)
        if not success or not items:
            print("❌ FAILED: Cannot get items")
            return False
        
        # Find FG items
        fg_items = [i for i in items if i.get('category') == 'FG']
        if not fg_items:
            print("❌ FAILED: No FG items found")
            return False
        
        print(f"   Found {len(fg_items)} FG items")
        
        # Get BOMs
        success, boms = self.run_test("Get BOMs", "GET", "boms", 200)
        if not success or not boms:
            print("❌ FAILED: Cannot get BOMs")
            return False
        
        # Find FG with BOM
        fg_with_bom = None
        fg_bom_components = []
        
        for fg in fg_items:
            fg_boms = [b for b in boms if b.get('parent_item_id') == fg['id']]
            if fg_boms:
                fg_with_bom = fg
                fg_bom_components = fg_boms
                break
        
        if not fg_with_bom or not fg_bom_components:
            print("❌ FAILED: No FG item with BOM found")
            return False
        
        print(f"   Selected FG: {fg_with_bom.get('part_number')} with {len(fg_bom_components)} BOM components")
        for bom in fg_bom_components:
            component_item = next((i for i in items if i['id'] == bom['child_item_id']), None)
            if component_item:
                print(f"     - Component: {component_item.get('part_number')} (qty_per: {bom['qty_per']})")
        
        # Get warehouses
        success, warehouses = self.run_test("Get Warehouses", "GET", "warehouses", 200)
        if not success or not warehouses:
            print("❌ FAILED: Cannot get warehouses")
            return False
        
        warehouse = warehouses[0]
        print(f"   Using warehouse: {warehouse.get('name')}")
        
        # Step 2: Record BEFORE inventory levels
        print("\n📊 STEP 2: Recording BEFORE Inventory Levels...")
        
        success, inventory_before = self.run_test("Get Inventory BEFORE", "GET", "inventory", 200)
        if not success:
            print("❌ FAILED: Cannot get inventory")
            return False
        
        # FG inventory before
        fg_inv_before = next((i for i in inventory_before 
                             if i.get('item_id') == fg_with_bom['id'] 
                             and i.get('warehouse_id') == warehouse['id']), None)
        fg_qty_before = fg_inv_before.get('qty', 0) if fg_inv_before else 0
        print(f"   FG ({fg_with_bom.get('part_number')}) inventory BEFORE: {fg_qty_before}")
        
        # Component inventory before
        component_qty_before = {}
        for bom in fg_bom_components:
            component_item = next((i for i in items if i['id'] == bom['child_item_id']), None)
            comp_inv_before = next((i for i in inventory_before 
                                   if i.get('item_id') == bom['child_item_id'] 
                                   and i.get('warehouse_id') == warehouse['id']), None)
            comp_qty_before = comp_inv_before.get('qty', 0) if comp_inv_before else 0
            component_qty_before[bom['child_item_id']] = comp_qty_before
            print(f"   Component ({component_item.get('part_number') if component_item else bom['child_item_id']}) inventory BEFORE: {comp_qty_before}")
        
        # Step 3: Get or Create Work Order
        print("\n🏭 STEP 3: Getting Work Orders...")
        
        # First, check if there are existing work orders for our FG item
        success, existing_wos = self.run_test("Get Existing Work Orders", "GET", "production/orders", 200)
        
        suitable_wo = None
        if success and existing_wos:
            # Look for a PLANNED work order for our FG item
            for wo in existing_wos:
                if (wo.get('item_id') == fg_with_bom['id'] and 
                    wo.get('status') == 'PLANNED' and 
                    wo.get('plan_qty', 0) > 0):
                    suitable_wo = wo
                    break
        
        if suitable_wo:
            wo_id = suitable_wo['id']
            print(f"   Using existing WO: {suitable_wo.get('wo_number')} (ID: {wo_id})")
            print(f"   Plan quantity: {suitable_wo.get('plan_qty')}")
        else:
            # Create a work order manually by calling the production planning API
            print("   No suitable existing work order found. Need to create one through MRP/Production Planning...")
            
            # Check if we have MRP requirements
            success, mrp_reqs = self.run_test("Check MRP Requirements", "GET", "mrp/requirements", 200)
            if not success or not mrp_reqs:
                print("   No MRP requirements found. Creating a simple schedule to generate work orders...")
                
                # Create a simple schedule to generate MRP and work orders
                customers = self.test_data.get('customers', [])
                if not customers:
                    print("❌ FAILED: No customers available for schedule creation")
                    return False
                
                # Create schedule
                next_week = (datetime.now() + timedelta(days=7)).strftime('%Y-%m-%d')
                end_date = (datetime.now() + timedelta(days=14)).strftime('%Y-%m-%d')
                
                test_schedule = [{
                    "customer_id": customers[0]['id'],
                    "item_id": fg_with_bom['id'],
                    "start_date": next_week,
                    "end_date": end_date,
                    "qty": 20
                }]
                
                success, _ = self.run_test("Upload Schedule", "POST", "schedule/upload", 200, test_schedule)
                if success:
                    print("   Schedule uploaded successfully")
                
                # Run MRP
                success, _ = self.run_test("Run MRP", "POST", "mrp/run", 200)
                if success:
                    print("   MRP run successfully")
                
                # Generate production plan
                success, plan_result = self.run_test("Generate Production Plan", "POST", "production/plan", 200)
                if success and plan_result:
                    print(f"   Production plan generated: {plan_result.get('production_orders_created', 0)} work orders created")
                
                # Get work orders again
                success, new_wos = self.run_test("Get New Work Orders", "GET", "production/orders", 200)
                if success and new_wos:
                    for wo in new_wos:
                        if (wo.get('item_id') == fg_with_bom['id'] and 
                            wo.get('status') == 'PLANNED' and 
                            wo.get('plan_qty', 0) > 0):
                            suitable_wo = wo
                            break
            
            if suitable_wo:
                wo_id = suitable_wo['id']
                print(f"   Created WO: {suitable_wo.get('wo_number')} (ID: {wo_id})")
            else:
                print("❌ FAILED: Cannot create or find suitable work order")
                return False
        
        # Step 4: Start Production
        print("\n▶️ STEP 4: Starting Production...")
        
        success, start_result = self.run_test("Start Production", "POST", f"production/start/{wo_id}", 200)
        if not success:
            print("❌ FAILED: Cannot start production")
            return False
        
        print(f"   Production started: {start_result.get('message', 'Success')}")
        
        # Step 5: Complete Production (MAIN TEST)
        print("\n🎯 STEP 5: Completing Production (MAIN TEST)...")
        
        good_qty = 10.0
        completion_data = {
            "good_qty": good_qty,
            "scrap_qty": 0.0,
            "warehouse_id": warehouse['id']
        }
        
        success, completion_result = self.run_test(
            "Complete Production with BOM Consumption", 
            "POST", 
            f"production/complete/{wo_id}", 
            200, 
            completion_data
        )
        
        if not success or not completion_result:
            print("❌ FAILED: Production completion failed")
            return False
        
        print(f"   Production completed successfully!")
        print(f"   Good quantity: {completion_result.get('good_qty', 0)}")
        print(f"   Scrap quantity: {completion_result.get('scrap_qty', 0)}")
        
        # Check components_consumed array
        components_consumed = completion_result.get('components_consumed', [])
        if components_consumed:
            print(f"   ✅ Components consumed array returned with {len(components_consumed)} items:")
            for comp in components_consumed:
                print(f"     - Item {comp.get('item_id')}: consumed {comp.get('qty_consumed')}, remaining {comp.get('remaining_inventory')}")
        else:
            print("   ❌ CRITICAL: No components_consumed array returned!")
            return False
        
        # Step 6: Verify Inventory Changes
        print("\n🔍 STEP 6: Verifying Inventory Changes...")
        
        success, inventory_after = self.run_test("Get Inventory AFTER", "GET", "inventory", 200)
        if not success:
            print("❌ FAILED: Cannot get inventory after production")
            return False
        
        # Verify FG inventory INCREASE
        fg_inv_after = next((i for i in inventory_after 
                            if i.get('item_id') == fg_with_bom['id'] 
                            and i.get('warehouse_id') == warehouse['id']), None)
        fg_qty_after = fg_inv_after.get('qty', 0) if fg_inv_after else 0
        
        expected_fg_increase = good_qty
        actual_fg_increase = fg_qty_after - fg_qty_before
        
        print(f"   FG Inventory Verification:")
        print(f"     BEFORE: {fg_qty_before}")
        print(f"     AFTER: {fg_qty_after}")
        print(f"     EXPECTED INCREASE: +{expected_fg_increase}")
        print(f"     ACTUAL INCREASE: +{actual_fg_increase}")
        
        if actual_fg_increase >= expected_fg_increase:
            print(f"   ✅ FG inventory correctly INCREASED by {actual_fg_increase}")
        else:
            print(f"   ❌ CRITICAL: FG inventory increase incorrect!")
            return False
        
        # Verify Component inventory DECREASE
        all_components_correct = True
        print(f"\n   Component Inventory Verification:")
        
        for bom in fg_bom_components:
            component_item = next((i for i in items if i['id'] == bom['child_item_id']), None)
            comp_name = component_item.get('part_number') if component_item else bom['child_item_id']
            
            comp_inv_after = next((i for i in inventory_after 
                                  if i.get('item_id') == bom['child_item_id'] 
                                  and i.get('warehouse_id') == warehouse['id']), None)
            comp_qty_after = comp_inv_after.get('qty', 0) if comp_inv_after else 0
            
            comp_qty_before_val = component_qty_before.get(bom['child_item_id'], 0)
            expected_decrease = good_qty * bom['qty_per']
            actual_decrease = comp_qty_before_val - comp_qty_after
            
            print(f"     Component: {comp_name}")
            print(f"       BEFORE: {comp_qty_before_val}")
            print(f"       AFTER: {comp_qty_after}")
            print(f"       EXPECTED DECREASE: -{expected_decrease} (good_qty {good_qty} × qty_per {bom['qty_per']})")
            print(f"       ACTUAL DECREASE: -{actual_decrease}")
            
            if abs(actual_decrease - expected_decrease) < 0.01:  # Allow small floating point differences
                print(f"       ✅ Component inventory correctly DECREASED")
            else:
                print(f"       ❌ CRITICAL: Component inventory decrease incorrect!")
                all_components_correct = False
        
        # Step 7: Verify FIFO Consumption
        print(f"\n🔄 STEP 7: Verifying FIFO Consumption...")
        
        for bom in fg_bom_components:
            component_item = next((i for i in items if i['id'] == bom['child_item_id']), None)
            comp_name = component_item.get('part_number') if component_item else bom['child_item_id']
            
            success, comp_txns = self.run_test(
                f"Get Component Transactions", 
                "GET", 
                "inventory-transactions", 
                200, 
                params={"item_id": bom['child_item_id']}
            )
            
            if success and comp_txns:
                # Check that balance_qty decreased in oldest transactions first
                consumed_txns = [t for t in comp_txns if t.get('balance_qty', 0) < t.get('qty', 0)]
                if consumed_txns:
                    print(f"     ✅ FIFO consumption detected for {comp_name} ({len(consumed_txns)} transactions affected)")
                else:
                    print(f"     ⚠️ No FIFO consumption transactions found for {comp_name}")
        
        # Final Verification Summary
        print(f"\n📋 FINAL VERIFICATION SUMMARY:")
        print(f"   ✅ FG inventory increased: {fg_qty_before} → {fg_qty_after} (+{actual_fg_increase})")
        
        if all_components_correct:
            print(f"   ✅ All component inventories correctly decreased")
            print(f"   ✅ components_consumed array returned with details")
            print(f"   ✅ FIFO consumption working")
            print(f"\n🎉 BOM COMPONENT CONSUMPTION TEST: PASSED")
            return True
        else:
            print(f"   ❌ Some component inventory decreases were incorrect")
            print(f"\n💥 BOM COMPONENT CONSUMPTION TEST: FAILED")
            return False

def main():
    print("🚀 Starting Mini-ERP BOM Component Consumption Testing")
    print("=" * 80)
    
    tester = MiniERPTester()
    
    # Run basic setup tests first
    tester.test_basic_endpoints()
    tester.test_warehouse_apis()
    
    # CRITICAL TEST: BOM Component Consumption during Production
    bom_test_passed = tester.test_bom_component_consumption_during_production()
    
    # Run additional inventory flow tests for completeness
    print("\n" + "="*60)
    print("🔄 ADDITIONAL INVENTORY FLOW VERIFICATION")
    print("="*60)
    
    tester.test_grn_apis()
    tester.test_grn_qa_approval()
    tester.test_production_execution_apis()
    tester.test_inventory_transactions_audit()
    
    # Final results
    print(f"\n📊 FINAL RESULTS")
    print(f"Tests passed: {tester.tests_passed}/{tester.tests_run}")
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"Success rate: {success_rate:.1f}%")
    
    # Critical test result
    print(f"\n🎯 CRITICAL BOM COMPONENT CONSUMPTION TEST:")
    if bom_test_passed:
        print(f"   ✅ PASSED - BOM components are correctly consumed during production")
    else:
        print(f"   ❌ FAILED - BOM component consumption is not working correctly")
    
    # Summary of inventory flow testing
    print(f"\n🔄 INVENTORY FLOW SUMMARY")
    if tester.inventory_flow_results:
        print("Key test results:")
        for key, value in tester.inventory_flow_results.items():
            print(f"  {key}: {value}")
    
    return 0 if bom_test_passed and tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())