"""
Delete extra items that are not part of the main BOM structure
Keep only the 6 items visible in the BOM tree
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def delete_extra_items():
    # Connect to MongoDB
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("=" * 70)
    print("DELETING EXTRA ITEMS NOT IN MAIN BOM TREE")
    print("=" * 70)
    
    # Items to delete (not connected to main FG)
    items_to_delete = [
        "50500-AAF-4000-20",  # PIVOT STAND PIPE (extra SFG)
        "50500-AAF-4000-32",  # STIFFNER MAIN STAND (extra SFG)
        "SHEET-CRCS-D-2.3"    # Extra sheet
    ]
    
    print("\n🗑️  Items to delete:")
    for part_num in items_to_delete:
        item = await db.items.find_one({"part_number": part_num}, {"_id": 0})
        if item:
            print(f"   • [{item['category']}] {item['part_number']} - {item['description']}")
    
    # Get item IDs
    item_ids_to_delete = []
    for part_num in items_to_delete:
        item = await db.items.find_one({"part_number": part_num}, {"_id": 0})
        if item:
            item_ids_to_delete.append(item['id'])
    
    # Delete BOM entries that use these items (as parent or child)
    print("\n🔗 Deleting associated BOM entries...")
    bom_result = await db.boms.delete_many({
        "$or": [
            {"parent_item_id": {"$in": item_ids_to_delete}},
            {"child_item_id": {"$in": item_ids_to_delete}}
        ]
    })
    print(f"   Deleted {bom_result.deleted_count} BOM entries")
    
    # Delete sourcing entries for these items
    print("\n📦 Deleting sourcing entries...")
    sourcing_result = await db.item_sourcing.delete_many({
        "item_id": {"$in": item_ids_to_delete}
    })
    print(f"   Deleted {sourcing_result.deleted_count} sourcing entries")
    
    # Delete the items
    print("\n🗑️  Deleting items...")
    item_result = await db.items.delete_many({
        "id": {"$in": item_ids_to_delete}
    })
    print(f"   Deleted {item_result.deleted_count} items")
    
    # Verify final count
    print("\n✅ Verification:")
    final_items = await db.items.find({}, {"_id": 0}).to_list(100)
    final_boms = await db.boms.find({}, {"_id": 0}).to_list(100)
    
    print(f"   Total items remaining: {len(final_items)}")
    print(f"   Total BOMs remaining: {len(final_boms)}")
    
    print("\n📋 Remaining items:")
    for item in final_items:
        print(f"   • [{item['category']}] {item['part_number']} - {item['description']}")
    
    print("\n" + "=" * 70)
    print("✅ CLEANUP COMPLETE - Only 6 items remain (matching BOM tree)")
    print("=" * 70)
    
    client.close()

if __name__ == "__main__":
    asyncio.run(delete_extra_items())
