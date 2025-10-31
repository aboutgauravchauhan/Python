"""
Keep only 2 warehouses: Remote Warehouse and Main Warehouse
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def cleanup_warehouses():
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("=" * 70)
    print("WAREHOUSE CLEANUP - Keep only Remote & Main Warehouses")
    print("=" * 70)
    
    # Get all warehouses
    warehouses = await db.warehouses.find({}, {"_id": 0}).to_list(100)
    print(f"\n📦 Current warehouses: {len(warehouses)}")
    for wh in warehouses:
        print(f"   • {wh['name']} (ID: {wh['id'][:12]}...)")
    
    # Keep only these two
    warehouses_to_keep = ["Remote Warehouse", "Main Warehouse"]
    
    # Get IDs to delete
    warehouses_to_delete = []
    for wh in warehouses:
        if wh['name'] not in warehouses_to_keep:
            warehouses_to_delete.append(wh['id'])
            print(f"\n🗑️  Will delete: {wh['name']}")
    
    if warehouses_to_delete:
        # Delete warehouses
        result = await db.warehouses.delete_many({"id": {"$in": warehouses_to_delete}})
        print(f"   Deleted {result.deleted_count} warehouses")
    
    # Verify
    remaining = await db.warehouses.find({}, {"_id": 0}).to_list(100)
    print(f"\n✅ Remaining warehouses: {len(remaining)}")
    for wh in remaining:
        print(f"   • {wh['name']}")
    
    print("\n" + "=" * 70)
    print("✅ WAREHOUSE CLEANUP COMPLETE")
    print("=" * 70)
    
    client.close()

if __name__ == "__main__":
    asyncio.run(cleanup_warehouses())
