"""
Inventory Gap Analysis Script
Traces the complete flow from demand to actual FG inventory
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def analyze_inventory_gap():
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("=" * 80)
    print("FG INVENTORY GAP ANALYSIS")
    print("=" * 80)
    
    # Get FG items
    fg_items = await db.items.find({"category": "FG"}, {"_id": 0}).to_list(100)
    
    if not fg_items:
        print("\n❌ No FG items found!")
        client.close()
        return
    
    fg_item = fg_items[0]
    fg_id = fg_item['id']
    print(f"\n📦 Analyzing FG: {fg_item['part_number']} - {fg_item['description']}")
    print(f"   Item ID: {fg_id}")
    
    # Step 1: Check Demand
    print("\n" + "="*80)
    print("STEP 1: DEMAND ANALYSIS")
    print("="*80)
    demands = await db.daily_demand.find({"item_id": fg_id}, {"_id": 0}).to_list(1000)
    total_demand = sum(d['qty'] for d in demands)
    print(f"📊 Total Daily Demand: {total_demand} units")
    print(f"   Number of demand records: {len(demands)}")
    
    # Step 2: Check MRP Requirements
    print("\n" + "="*80)
    print("STEP 2: MRP REQUIREMENTS")
    print("="*80)
    mrp_reqs = await db.mrp_requirements.find({"item_id": fg_id}, {"_id": 0}).to_list(1000)
    total_mrp = sum(r['qty'] for r in mrp_reqs)
    print(f"📊 Total MRP Requirement: {total_mrp} units")
    print(f"   Number of MRP records: {len(mrp_reqs)}")
    
    # Step 3: Check Production Orders
    print("\n" + "="*80)
    print("STEP 3: PRODUCTION ORDERS")
    print("="*80)
    all_wos = await db.production_orders.find({"item_id": fg_id}, {"_id": 0}).to_list(1000)
    
    planned_wos = [w for w in all_wos if w['status'] == 'PLANNED']
    running_wos = [w for w in all_wos if w['status'] == 'RUNNING']
    completed_wos = [w for w in all_wos if w['status'] == 'COMPLETED']
    
    total_planned_qty = sum(w['plan_qty'] for w in all_wos)
    total_completed_qty = sum(w.get('good_qty', 0) for w in completed_wos)
    
    print(f"📊 Production Order Status:")
    print(f"   Total WOs: {len(all_wos)}")
    print(f"   - Planned: {len(planned_wos)} WOs")
    print(f"   - Running: {len(running_wos)} WOs")
    print(f"   - Completed: {len(completed_wos)} WOs")
    print(f"\n📊 Production Quantities:")
    print(f"   Total Planned Qty: {total_planned_qty} units")
    print(f"   Total Completed (Good) Qty: {total_completed_qty} units")
    print(f"   ⚠️  Gap (Not Completed): {total_planned_qty - total_completed_qty} units")
    
    if len(planned_wos) > 0 or len(running_wos) > 0:
        print(f"\n⚠️  WARNING: {len(planned_wos) + len(running_wos)} WOs are not completed!")
    
    # Step 4: Check BOM Components
    print("\n" + "="*80)
    print("STEP 4: BOM STRUCTURE & COMPONENT AVAILABILITY")
    print("="*80)
    bom_entries = await db.boms.find({"parent_item_id": fg_id}, {"_id": 0}).to_list(100)
    print(f"📊 BOM Components: {len(bom_entries)} items")
    
    for bom in bom_entries:
        component = await db.items.find_one({"id": bom['child_item_id']}, {"_id": 0})
        comp_inv = await db.inventory.find_one({"item_id": bom['child_item_id']}, {"_id": 0})
        
        required_for_planned = total_planned_qty * bom['qty_per']
        available = comp_inv['qty'] if comp_inv else 0
        
        print(f"\n   Component: {component['part_number']}")
        print(f"   - Qty per FG: {bom['qty_per']}")
        print(f"   - Required for all production: {required_for_planned} units")
        print(f"   - Current Inventory: {available} units")
        
        if available < required_for_planned:
            shortage = required_for_planned - available
            print(f"   ⚠️  SHORTAGE: {shortage} units (Cannot complete all production!)")
    
    # Step 5: Check GRN Status
    print("\n" + "="*80)
    print("STEP 5: GRN STATUS (Component Receipts)")
    print("="*80)
    
    # Get all POs for components
    for bom in bom_entries:
        component = await db.items.find_one({"id": bom['child_item_id']}, {"_id": 0})
        pos = await db.purchase_orders.find({"item_id": bom['child_item_id']}, {"_id": 0}).to_list(1000)
        
        if pos:
            print(f"\n   Component: {component['part_number']}")
            print(f"   POs Created: {len(pos)}")
            
            for po in pos:
                # Check if GRN exists for this PO
                grn = await db.grn.find_one({"po_id": po['id']}, {"_id": 0})
                if grn:
                    print(f"   - PO: {po.get('po_number', po['id'][:8])} → GRN: {grn['qa_status']} (Qty: {grn['qty']})")
                else:
                    print(f"   - PO: {po.get('po_number', po['id'][:8])} → ⚠️  NO GRN CREATED!")
    
    # Step 6: Check Actual FG Inventory
    print("\n" + "="*80)
    print("STEP 6: ACTUAL FG INVENTORY")
    print("="*80)
    fg_inventory = await db.inventory.find({"item_id": fg_id}, {"_id": 0}).to_list(100)
    
    total_fg_inventory = sum(inv['qty'] for inv in fg_inventory)
    print(f"📊 Current FG Inventory: {total_fg_inventory} units")
    
    for inv in fg_inventory:
        warehouse = await db.warehouses.find_one({"id": inv['warehouse_id']}, {"_id": 0})
        wh_name = warehouse['name'] if warehouse else "Unknown"
        print(f"   - {wh_name}: {inv['qty']} units")
    
    # Step 7: Check Dispatch
    print("\n" + "="*80)
    print("STEP 7: DISPATCH (FG Consumed)")
    print("="*80)
    dispatches = await db.dispatch.find({"item_id": fg_id}, {"_id": 0}).to_list(1000)
    total_dispatched = sum(d['qty'] for d in dispatches)
    print(f"📊 Total Dispatched: {total_dispatched} units")
    print(f"   Number of dispatches: {len(dispatches)}")
    
    # Final Summary
    print("\n" + "="*80)
    print("SUMMARY & GAP ANALYSIS")
    print("="*80)
    print(f"1. Total Demand: {total_demand} units")
    print(f"2. MRP Planned: {total_mrp} units")
    print(f"3. Production Planned: {total_planned_qty} units")
    print(f"4. Production Completed: {total_completed_qty} units")
    print(f"5. Current FG Inventory: {total_fg_inventory} units")
    print(f"6. Total Dispatched: {total_dispatched} units")
    
    print(f"\n📊 INVENTORY EQUATION:")
    print(f"   Expected: Completed Production ({total_completed_qty}) - Dispatched ({total_dispatched}) = {total_completed_qty - total_dispatched}")
    print(f"   Actual: {total_fg_inventory}")
    print(f"   Difference: {(total_completed_qty - total_dispatched) - total_fg_inventory}")
    
    print(f"\n🔍 GAP IDENTIFICATION:")
    if total_completed_qty < total_planned_qty:
        gap = total_planned_qty - total_completed_qty
        print(f"   ⚠️  PRODUCTION NOT COMPLETED: {gap} units ({len(planned_wos) + len(running_wos)} WOs pending)")
    
    if total_fg_inventory < (total_completed_qty - total_dispatched):
        print(f"   ⚠️  INVENTORY CALCULATION ISSUE: Check inventory transactions")
    
    if total_fg_inventory < total_demand:
        print(f"   ⚠️  INVENTORY SHORTAGE: {total_demand - total_fg_inventory} units short of demand")
    
    print("\n" + "="*80)
    
    client.close()

if __name__ == "__main__":
    asyncio.run(analyze_inventory_gap())
