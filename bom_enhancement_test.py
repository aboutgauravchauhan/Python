import requests
import sys
import json
from datetime import datetime, timedelta

class BOMEnhancementTester:
    def __init__(self, base_url="https://smart-inventory-118.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.test_data = {}
        self.bom_test_results = {}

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
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, params=params)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, params=params)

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

    def setup_test_data(self):
        """Get master data needed for BOM testing"""
        print("\n=== SETTING UP TEST DATA ===")
        
        # Get items
        success, items = self.run_test("Get Items", "GET", "items", 200)
        if success and items:
            self.test_data['items'] = items
            fg_items = [i for i in items if i.get('category') == 'FG']
            sfg_items = [i for i in items if i.get('category') == 'SFG']
            rm_items = [i for i in items if i.get('category') == 'RM']
            bop_items = [i for i in items if i.get('category') == 'BOP']
            print(f"   Found {len(items)} items: {len(fg_items)} FG, {len(sfg_items)} SFG, {len(rm_items)} RM, {len(bop_items)} BOP")
        
        # Get existing BOMs
        success, boms = self.run_test("Get BOMs", "GET", "boms", 200)
        if success and boms:
            self.test_data['boms'] = boms
            print(f"   Found {len(boms)} existing BOM entries")
        
        # Get customers and daily demands for MRP testing
        success, customers = self.run_test("Get Customers", "GET", "customers", 200)
        if success and customers:
            self.test_data['customers'] = customers
        
        success, daily_demands = self.run_test("Get Daily Demands", "GET", "schedule/daily", 200)
        if success and daily_demands:
            self.test_data['daily_demands'] = daily_demands
            print(f"   Found {len(daily_demands)} daily demand records")

    def test_bom_update_api(self):
        """Test BOM Update API (PUT /api/boms/{id})"""
        print("\n=== TESTING BOM UPDATE API ===")
        
        if not self.test_data.get('boms'):
            print("❌ No existing BOMs found for update testing")
            return
        
        # Get an existing BOM to update
        test_bom = self.test_data['boms'][0]
        bom_id = test_bom['id']
        
        print(f"   Testing with BOM ID: {bom_id}")
        print(f"   Original qty_per: {test_bom.get('qty_per')}")
        print(f"   Original operation_seq: {test_bom.get('operation_seq')}")
        
        # Update BOM with new qty_per and operation_seq
        original_qty_per = test_bom.get('qty_per', 1.0)
        original_operation_seq = test_bom.get('operation_seq', 10)
        
        new_qty_per = original_qty_per + 0.5
        new_operation_seq = original_operation_seq + 5
        
        update_data = {
            "qty_per": new_qty_per,
            "operation_seq": new_operation_seq
        }
        
        success, update_result = self.run_test(
            "Update BOM", 
            "PUT", 
            f"boms/{bom_id}", 
            200, 
            update_data
        )
        
        if success and update_result:
            print(f"   ✅ BOM update successful: {update_result}")
        
        # Verify the update by getting the BOM again
        success, updated_boms = self.run_test("Get BOMs After Update", "GET", "boms", 200)
        if success and updated_boms:
            updated_bom = next((b for b in updated_boms if b['id'] == bom_id), None)
            if updated_bom:
                if (updated_bom.get('qty_per') == new_qty_per and 
                    updated_bom.get('operation_seq') == new_operation_seq):
                    print(f"   ✅ BOM successfully updated in database")
                    print(f"   New qty_per: {updated_bom.get('qty_per')}")
                    print(f"   New operation_seq: {updated_bom.get('operation_seq')}")
                    self.bom_test_results['update_test'] = 'PASSED'
                else:
                    print(f"   ❌ BOM update not reflected in database")
                    self.bom_test_results['update_test'] = 'FAILED'
            else:
                print(f"   ❌ Updated BOM not found in database")
                self.bom_test_results['update_test'] = 'FAILED'

    def test_bom_delete_api(self):
        """Test BOM Delete API (DELETE /api/boms/{id})"""
        print("\n=== TESTING BOM DELETE API ===")
        
        if not self.test_data.get('boms') or len(self.test_data['boms']) < 2:
            print("❌ Need at least 2 BOMs for delete testing")
            return
        
        # Use the last BOM for deletion (less critical)
        test_bom = self.test_data['boms'][-1]
        bom_id = test_bom['id']
        
        print(f"   Testing deletion of BOM ID: {bom_id}")
        print(f"   Parent Item: {test_bom.get('parent_item_id')}")
        print(f"   Child Item: {test_bom.get('child_item_id')}")
        
        # Count BOMs before deletion
        bom_count_before = len(self.test_data['boms'])
        
        # Delete the BOM
        success, delete_result = self.run_test(
            "Delete BOM", 
            "DELETE", 
            f"boms/{bom_id}", 
            200
        )
        
        if success and delete_result:
            print(f"   ✅ BOM deletion successful: {delete_result}")
        
        # Verify deletion by getting BOMs again
        success, boms_after_delete = self.run_test("Get BOMs After Delete", "GET", "boms", 200)
        if success and boms_after_delete:
            deleted_bom = next((b for b in boms_after_delete if b['id'] == bom_id), None)
            if not deleted_bom:
                print(f"   ✅ BOM successfully deleted from database")
                print(f"   BOM count before: {bom_count_before}, after: {len(boms_after_delete)}")
                self.bom_test_results['delete_test'] = 'PASSED'
            else:
                print(f"   ❌ BOM still exists in database after deletion")
                self.bom_test_results['delete_test'] = 'FAILED'
        
        # Try to get the deleted BOM directly (should return 404 or empty)
        success, get_deleted = self.run_test(
            "Get Deleted BOM", 
            "GET", 
            f"boms/{bom_id}", 
            404
        )
        if success:
            print(f"   ✅ Deleted BOM correctly returns 404")

    def test_one_bom_per_fg_restriction(self):
        """Test One BOM per FG Restriction"""
        print("\n=== TESTING ONE BOM PER FG RESTRICTION ===")
        
        if not self.test_data.get('items'):
            print("❌ No items found for FG restriction testing")
            return
        
        # Get FG items
        fg_items = [i for i in self.test_data['items'] if i.get('category') == 'FG']
        if not fg_items:
            print("❌ No FG items found")
            return
        
        # Get existing BOMs to check which FG items already have BOMs
        existing_boms = self.test_data.get('boms', [])
        fg_with_boms = set(bom['parent_item_id'] for bom in existing_boms 
                          if any(item['id'] == bom['parent_item_id'] and item.get('category') == 'FG' 
                                for item in self.test_data['items']))
        
        print(f"   Found {len(fg_items)} FG items")
        print(f"   {len(fg_with_boms)} FG items already have BOMs")
        
        # Test case 1: Try to create duplicate BOM for FG that already has one
        if fg_with_boms:
            fg_with_bom = next(item for item in fg_items if item['id'] in fg_with_boms)
            print(f"   Testing duplicate BOM creation for FG: {fg_with_bom.get('part_number')}")
            
            # Get a child item (any non-FG item)
            child_items = [i for i in self.test_data['items'] if i.get('category') != 'FG']
            if child_items:
                child_item = child_items[0]
                
                duplicate_bom = {
                    "parent_item_id": fg_with_bom['id'],
                    "child_item_id": child_item['id'],
                    "qty_per": 1.0,
                    "operation_seq": 10
                }
                
                success, error_response = self.run_test(
                    "Create Duplicate BOM for FG", 
                    "POST", 
                    "boms", 
                    400,  # Expecting 400 error
                    duplicate_bom
                )
                
                if success:
                    print(f"   ✅ Duplicate BOM creation correctly rejected with 400 error")
                    if 'detail' in error_response:
                        print(f"   Error message: {error_response['detail']}")
                        if "Only one BOM is allowed per finished good" in error_response['detail']:
                            print(f"   ✅ Error message is user-friendly and informative")
                            self.bom_test_results['duplicate_bom_test'] = 'PASSED'
                        else:
                            print(f"   ❌ Error message not as expected")
                            self.bom_test_results['duplicate_bom_test'] = 'PARTIAL'
                    else:
                        self.bom_test_results['duplicate_bom_test'] = 'PARTIAL'
                else:
                    print(f"   ❌ Duplicate BOM creation should have been rejected")
                    self.bom_test_results['duplicate_bom_test'] = 'FAILED'
        
        # Test case 2: Create first BOM for FG without BOM, then try to create second
        fg_without_boms = [item for item in fg_items if item['id'] not in fg_with_boms]
        if fg_without_boms:
            fg_item = fg_without_boms[0]
            print(f"   Testing first BOM creation for FG: {fg_item.get('part_number')}")
            
            child_items = [i for i in self.test_data['items'] if i.get('category') != 'FG']
            if len(child_items) >= 2:
                child_item1 = child_items[0]
                child_item2 = child_items[1]
                
                # Create first BOM (should succeed)
                first_bom = {
                    "parent_item_id": fg_item['id'],
                    "child_item_id": child_item1['id'],
                    "qty_per": 2.0,
                    "operation_seq": 10
                }
                
                success, first_bom_result = self.run_test(
                    "Create First BOM for FG", 
                    "POST", 
                    "boms", 
                    200,
                    first_bom
                )
                
                if success and first_bom_result:
                    print(f"   ✅ First BOM creation successful")
                    first_bom_id = first_bom_result.get('id')
                    
                    # Now try to create second BOM for same FG (should fail)
                    second_bom = {
                        "parent_item_id": fg_item['id'],
                        "child_item_id": child_item2['id'],
                        "qty_per": 1.0,
                        "operation_seq": 20
                    }
                    
                    success, second_bom_error = self.run_test(
                        "Create Second BOM for Same FG", 
                        "POST", 
                        "boms", 
                        400,  # Expecting 400 error
                        second_bom
                    )
                    
                    if success:
                        print(f"   ✅ Second BOM creation correctly rejected")
                        if 'detail' in second_bom_error:
                            print(f"   Error message: {second_bom_error['detail']}")
                        self.bom_test_results['first_then_second_bom_test'] = 'PASSED'
                    else:
                        print(f"   ❌ Second BOM creation should have been rejected")
                        self.bom_test_results['first_then_second_bom_test'] = 'FAILED'
                    
                    # Clean up: delete the first BOM we created
                    if first_bom_id:
                        self.run_test("Cleanup First BOM", "DELETE", f"boms/{first_bom_id}", 200)
                else:
                    print(f"   ❌ First BOM creation failed")

    def test_mrp_multi_level_bom_explosion(self):
        """Test MRP Multi-Level BOM Explosion Verification"""
        print("\n=== TESTING MRP MULTI-LEVEL BOM EXPLOSION ===")
        
        # First verify BOM structure exists
        success, boms = self.run_test("Get BOM Structure", "GET", "boms", 200)
        if not success or not boms:
            print("❌ No BOM structure found for MRP testing")
            return
        
        print(f"   Found {len(boms)} BOM entries")
        
        # Analyze BOM structure for multi-level hierarchy
        parent_items = set(bom['parent_item_id'] for bom in boms)
        child_items = set(bom['child_item_id'] for bom in boms)
        
        # Items that are both parent and child indicate multi-level structure
        intermediate_items = parent_items.intersection(child_items)
        
        print(f"   Parent items: {len(parent_items)}")
        print(f"   Child items: {len(child_items)}")
        print(f"   Intermediate items (SFG/BOP): {len(intermediate_items)}")
        
        if intermediate_items:
            print(f"   ✅ Multi-level BOM structure detected")
        else:
            print(f"   ⚠️  No multi-level structure found - testing with available BOMs")
        
        # Check if we have daily demands
        success, daily_demands = self.run_test("Get Daily Demands", "GET", "schedule/daily", 200)
        if not success or not daily_demands:
            print("❌ No daily demands found - cannot run MRP")
            return
        
        print(f"   Found {len(daily_demands)} daily demand records")
        
        # Run MRP calculation
        success, mrp_result = self.run_test("Run MRP Calculation", "POST", "mrp/run", 200)
        if not success or not mrp_result:
            print("❌ MRP calculation failed")
            return
        
        print(f"   ✅ MRP calculation successful: {mrp_result}")
        
        # Get MRP requirements
        success, requirements = self.run_test("Get MRP Requirements", "GET", "mrp/requirements", 200)
        if not success or not requirements:
            print("❌ No MRP requirements generated")
            return
        
        print(f"   Found {len(requirements)} MRP requirements")
        
        # Analyze requirement levels and quantities
        level_analysis = {}
        item_requirements = {}
        
        for req in requirements:
            level = req.get('level', 0)
            item_id = req.get('item_id')
            qty = req.get('qty', 0)
            parent_id = req.get('parent_item_id')
            
            if level not in level_analysis:
                level_analysis[level] = []
            level_analysis[level].append(req)
            
            if item_id not in item_requirements:
                item_requirements[item_id] = []
            item_requirements[item_id].append(req)
        
        print(f"\n   📊 MRP LEVEL ANALYSIS:")
        for level in sorted(level_analysis.keys()):
            reqs_at_level = level_analysis[level]
            print(f"   Level {level}: {len(reqs_at_level)} requirements")
            
            # Show sample requirements at this level
            for req in reqs_at_level[:3]:  # Show first 3
                item_info = next((item for item in self.test_data['items'] if item['id'] == req['item_id']), {})
                item_category = item_info.get('category', 'UNKNOWN')
                item_part = item_info.get('part_number', req['item_id'][:8])
                parent_info = ""
                if req.get('parent_item_id'):
                    parent_item = next((item for item in self.test_data['items'] if item['id'] == req['parent_item_id']), {})
                    parent_info = f" (from {parent_item.get('part_number', req['parent_item_id'][:8])})"
                print(f"     {item_part} ({item_category}): {req['qty']} units{parent_info}")
        
        # Verify level structure
        verification_results = []
        
        # Check if FG items appear at level 0
        level_0_items = [req for req in requirements if req.get('level') == 0]
        fg_at_level_0 = []
        for req in level_0_items:
            item_info = next((item for item in self.test_data['items'] if item['id'] == req['item_id']), {})
            if item_info.get('category') == 'FG':
                fg_at_level_0.append(req)
        
        if fg_at_level_0:
            print(f"   ✅ FG items correctly appear at level 0: {len(fg_at_level_0)} items")
            verification_results.append('FG_LEVEL_0_OK')
        else:
            print(f"   ❌ No FG items found at level 0")
            verification_results.append('FG_LEVEL_0_FAIL')
        
        # Check if SFG/BOP items appear at level 1 or higher
        higher_level_items = [req for req in requirements if req.get('level') > 0]
        sfg_bop_at_higher_levels = []
        for req in higher_level_items:
            item_info = next((item for item in self.test_data['items'] if item['id'] == req['item_id']), {})
            if item_info.get('category') in ['SFG', 'BOP']:
                sfg_bop_at_higher_levels.append(req)
        
        if sfg_bop_at_higher_levels:
            print(f"   ✅ SFG/BOP items appear at higher levels: {len(sfg_bop_at_higher_levels)} items")
            verification_results.append('SFG_BOP_LEVELS_OK')
        else:
            print(f"   ⚠️  No SFG/BOP items found at higher levels")
            verification_results.append('SFG_BOP_LEVELS_PARTIAL')
        
        # Verify quantity calculations (BOM explosion)
        print(f"\n   🔍 QUANTITY CALCULATION VERIFICATION:")
        
        # Find a multi-level example if available
        quantity_verification = []
        for bom in boms:
            parent_id = bom['parent_item_id']
            child_id = bom['child_item_id']
            qty_per = bom['qty_per']
            
            # Find parent requirements
            parent_reqs = [req for req in requirements if req['item_id'] == parent_id]
            child_reqs = [req for req in requirements if req['item_id'] == child_id and req.get('parent_item_id') == parent_id]
            
            if parent_reqs and child_reqs:
                parent_req = parent_reqs[0]
                child_req = child_reqs[0]
                
                expected_child_qty = parent_req['qty'] * qty_per
                actual_child_qty = child_req['qty']
                
                parent_item = next((item for item in self.test_data['items'] if item['id'] == parent_id), {})
                child_item = next((item for item in self.test_data['items'] if item['id'] == child_id), {})
                
                print(f"   BOM: {parent_item.get('part_number', parent_id[:8])} -> {child_item.get('part_number', child_id[:8])}")
                print(f"   Parent qty: {parent_req['qty']}, BOM qty_per: {qty_per}")
                print(f"   Expected child qty: {expected_child_qty}, Actual: {actual_child_qty}")
                
                if abs(actual_child_qty - expected_child_qty) < 0.01:  # Allow small floating point differences
                    print(f"   ✅ Quantity calculation correct")
                    quantity_verification.append('QTY_CALC_OK')
                else:
                    print(f"   ❌ Quantity calculation incorrect")
                    quantity_verification.append('QTY_CALC_FAIL')
                
                break  # Test one example
        
        # Verify parent_item_id is correctly set
        parent_id_verification = []
        child_reqs_with_parents = [req for req in requirements if req.get('parent_item_id')]
        if child_reqs_with_parents:
            print(f"   ✅ Parent-child relationships correctly maintained: {len(child_reqs_with_parents)} child requirements")
            parent_id_verification.append('PARENT_ID_OK')
        else:
            print(f"   ❌ No parent-child relationships found in requirements")
            parent_id_verification.append('PARENT_ID_FAIL')
        
        # Overall MRP verification result
        all_verifications = verification_results + quantity_verification + parent_id_verification
        passed_verifications = len([v for v in all_verifications if 'OK' in v])
        total_verifications = len(all_verifications)
        
        if passed_verifications == total_verifications:
            self.bom_test_results['mrp_explosion_test'] = 'PASSED'
            print(f"\n   ✅ MRP Multi-Level BOM Explosion: ALL VERIFICATIONS PASSED ({passed_verifications}/{total_verifications})")
        elif passed_verifications > total_verifications / 2:
            self.bom_test_results['mrp_explosion_test'] = 'PARTIAL'
            print(f"\n   ⚠️  MRP Multi-Level BOM Explosion: PARTIAL PASS ({passed_verifications}/{total_verifications})")
        else:
            self.bom_test_results['mrp_explosion_test'] = 'FAILED'
            print(f"\n   ❌ MRP Multi-Level BOM Explosion: FAILED ({passed_verifications}/{total_verifications})")

    def run_all_tests(self):
        """Run all BOM enhancement tests"""
        print("🚀 Starting BOM Enhancement Testing")
        print("=" * 60)
        
        # Setup test data
        self.setup_test_data()
        
        # Run BOM enhancement tests
        self.test_bom_update_api()
        self.test_bom_delete_api()
        self.test_one_bom_per_fg_restriction()
        self.test_mrp_multi_level_bom_explosion()
        
        # Final results
        print(f"\n📊 BOM ENHANCEMENT TEST RESULTS")
        print("=" * 60)
        print(f"Tests passed: {self.tests_passed}/{self.tests_run}")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        print(f"Success rate: {success_rate:.1f}%")
        
        print(f"\n🔍 DETAILED BOM TEST RESULTS:")
        for test_name, result in self.bom_test_results.items():
            status_emoji = "✅" if result == 'PASSED' else "⚠️" if result == 'PARTIAL' else "❌"
            print(f"  {status_emoji} {test_name}: {result}")
        
        return self.tests_passed, self.tests_run, self.bom_test_results

def main():
    tester = BOMEnhancementTester()
    passed, total, results = tester.run_all_tests()
    
    # Return 0 if all critical tests passed, 1 otherwise
    critical_failures = [k for k, v in results.items() if v == 'FAILED']
    return 0 if not critical_failures else 1

if __name__ == "__main__":
    sys.exit(main())