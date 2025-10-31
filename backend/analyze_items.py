"""
Analyze current items and their usage in BOMs
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def analyze_items_and_boms():
    # Connect to MongoDB
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("=" * 70)
    print("ITEM & BOM ANALYSIS")
    print("=" * 70)
    
    # Get all items
    items = await db.items.find({}, {"_id": 0}).to_list(100)
    print(f"\n📦 Total Items: {len(items)}")
    print("\nAll Items:")
    for item in items:
        print(f"   • [{item['category']}] {item['part_number']} - {item['description']} (ID: {item['id'][:8]}...)")
    
    # Get all BOMs
    boms = await db.boms.find({}, {"_id": 0}).to_list(100)
    print(f"\n🔗 Total BOMs: {len(boms)}")
    
    # Build parent-child mapping
    print("\n📋 BOM Structure (Parent → Child):")
    for bom in boms:
        parent = next((i for i in items if i['id'] == bom['parent_item_id']), None)
        child = next((i for i in items if i['id'] == bom['child_item_id']), None)
        
        parent_name = f"[{parent['category']}] {parent['part_number']}" if parent else "UNKNOWN"
        child_name = f"[{child['category']}] {child['part_number']}" if child else "UNKNOWN"
        
        print(f"   {parent_name} → {child_name} (qty: {bom['qty_per']})")
    
    # Count items by category
    print("\n📊 Items by Category:")
    categories = {}
    for item in items:
        cat = item['category']
        if cat not in categories:
            categories[cat] = []
        categories[cat].append(item['part_number'])
    
    for cat, item_list in categories.items():
        print(f"   {cat}: {len(item_list)} items")
        for part_num in item_list:
            print(f"      - {part_num}")
    
    # Expected vs Actual
    print("\n🎯 Expected vs Actual:")
    print("   Expected: 1 FG, 1 SFG, 2 BOP, 1 Tube, 1 Sheet = 6 items")
    print(f"   Actual: {len(items)} items")
    
    if len(items) > 6:
        print(f"\n⚠️  EXTRA ITEMS FOUND: {len(items) - 6} items")
        print("   These items are being used in BOMs above")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(analyze_items_and_boms())
