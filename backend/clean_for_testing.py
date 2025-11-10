"""
Clean Transactional Data - Keep BOMs and Master Data
This will reset the system for fresh testing while preserving:
- BOMs
- Items
- Vendors
- Customers
- Warehouses
- Machines, Skills, Manpower
- Item Sourcing
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def clean_transactional_data():
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("=" * 80)
    print("CLEANING TRANSACTIONAL DATA FOR FRESH TESTING")
    print("=" * 80)
    
    # Collections to clear (transactional data)
    transactional_collections = [
        "customer_monthly_schedules",
        "daily_demand",
        "mrp_requirements",
        "purchase_orders",
        "production_orders",
        "inventory",
        "inventory_transactions",
        "grn",
        "dispatch",
        "vendor_shipments",
        "manual_transactions"
    ]
    
    print("\n🗑️  Deleting transactional data...")
    total_deleted = 0
    
    for collection_name in transactional_collections:
        count_before = await db[collection_name].count_documents({})
        result = await db[collection_name].delete_many({})
        total_deleted += result.deleted_count
        print(f"   ✅ {collection_name}: Deleted {result.deleted_count} records (was {count_before})")
    
    print(f"\n📊 Total records deleted: {total_deleted}")
    
    # Verify master data is intact
    print("\n" + "=" * 80)
    print("VERIFYING MASTER DATA (Should be intact)")
    print("=" * 80)
    
    master_collections = {
        "items": "Items",
        "boms": "BOMs",
        "vendors": "Vendors",
        "customers": "Customers",
        "warehouses": "Warehouses",
        "machines": "Machines",
        "skills": "Skills",
        "manpower": "Manpower",
        "item_sourcing": "Item Sourcing",
        "customer_calendar": "Customer Calendar"
    }
    
    for collection_name, display_name in master_collections.items():
        count = await db[collection_name].count_documents({})
        print(f"   ✅ {display_name}: {count} records")
    
    # Show BOM structure
    print("\n" + "=" * 80)
    print("BOM STRUCTURE (Preserved)")
    print("=" * 80)
    
    boms = await db.boms.find({}, {"_id": 0}).to_list(1000)
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    
    print(f"📦 Total BOM entries: {len(boms)}")
    
    # Group by parent
    from collections import defaultdict
    bom_by_parent = defaultdict(list)
    for bom in boms:
        bom_by_parent[bom['parent_item_id']].append(bom)
    
    for parent_id, children in bom_by_parent.items():
        parent = next((i for i in items if i['id'] == parent_id), None)
        if parent:
            print(f"\n   [{parent['category']}] {parent['part_number']}")
            for bom in children:
                child = next((i for i in items if i['id'] == bom['child_item_id']), None)
                if child:
                    print(f"      └─ [{child['category']}] {child['part_number']} (Qty: {bom['qty_per']})")
    
    print("\n" + "=" * 80)
    print("✅ SYSTEM CLEANED - READY FOR FRESH TESTING!")
    print("=" * 80)
    print("\n📝 You can now test the complete flow:")
    print("   1. Upload Schedule")
    print("   2. Generate Daily Demand")
    print("   3. Run MRP")
    print("   4. Generate POs")
    print("   5. Create Shipments")
    print("   6. Create GRN & QA Approve")
    print("   7. Complete Production")
    print("   8. Create Dispatch")
    print("   9. Check Transactions tab for automatic records")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(clean_transactional_data())
