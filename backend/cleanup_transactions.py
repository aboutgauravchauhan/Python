"""
Fresh Start Script - Clear all transactional data and keep only BOM-related items
Keeps: Master data (customers, vendors, warehouses, skills, machines, manpower, BOMs)
Clears: All transactions, inventory, demands, MRP, POs, production, etc.
Items: Keep only items used in BOMs (delete unused items)
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def cleanup_for_fresh_start():
    # Connect to MongoDB
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("=" * 70)
    print("FRESH START CLEANUP - Clearing all transactional data")
    print("=" * 70)
    
    # Step 1: Clear all transactional collections
    print("\n📋 Step 1: Clearing transactional data...")
    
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
    
    for collection_name in transactional_collections:
        count_before = await db[collection_name].count_documents({})
        result = await db[collection_name].delete_many({})
        print(f"   ✅ {collection_name}: Deleted {result.deleted_count} records (was {count_before})")
    
    # Step 2: Get items used in BOMs
    print("\n📋 Step 2: Identifying items used in BOMs...")
    
    boms = await db.boms.find({}, {"_id": 0}).to_list(1000)
    
    # Collect all item IDs used in BOMs
    items_in_bom = set()
    for bom in boms:
        items_in_bom.add(bom['parent_item_id'])  # Parent (FG/SFG)
        items_in_bom.add(bom['child_item_id'])   # Child (component)
    
    print(f"   📦 Found {len(items_in_bom)} unique items used in BOMs")
    
    # Step 3: Get all items and delete unused ones
    print("\n📋 Step 3: Cleaning up item master...")
    
    all_items = await db.items.find({}, {"_id": 0}).to_list(1000)
    total_items = len(all_items)
    
    items_to_delete = []
    for item in all_items:
        if item['id'] not in items_in_bom:
            items_to_delete.append(item['id'])
    
    print(f"   📊 Total items: {total_items}")
    print(f"   ✅ Items to keep (in BOM): {len(items_in_bom)}")
    print(f"   ❌ Items to delete (not in BOM): {len(items_to_delete)}")
    
    # Delete unused items
    if items_to_delete:
        result = await db.items.delete_many({"id": {"$in": items_to_delete}})
        print(f"   🗑️  Deleted {result.deleted_count} unused items")
        
        # Also clean up sourcing for deleted items
        sourcing_result = await db.item_sourcing.delete_many({"item_id": {"$in": items_to_delete}})
        if sourcing_result.deleted_count > 0:
            print(f"   🗑️  Deleted {sourcing_result.deleted_count} sourcing records for deleted items")
    
    # Step 4: Verify master data is intact
    print("\n📋 Step 4: Verifying master data (should be intact)...")
    
    master_collections = {
        "customers": "Customers",
        "vendors": "Vendors",
        "warehouses": "Warehouses",
        "machines": "Machines",
        "skills": "Skills",
        "manpower": "Manpower",
        "boms": "BOMs",
        "items": "Items (BOM-related only)",
        "item_sourcing": "Item Sourcing"
    }
    
    for collection_name, display_name in master_collections.items():
        count = await db[collection_name].count_documents({})
        print(f"   ✅ {display_name}: {count} records")
    
    print("\n" + "=" * 70)
    print("✅ CLEANUP COMPLETE - Ready for fresh start!")
    print("=" * 70)
    print("\n📝 Summary:")
    print("   • All transactional data cleared (inventory = 0)")
    print("   • Master data preserved")
    print(f"   • Items cleaned: {len(items_in_bom)} BOM-related items kept")
    print("\n🎯 You can now start fresh transactions!")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(cleanup_for_fresh_start())
