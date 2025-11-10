"""
Delete all vendors from vendor master
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def delete_all_vendors():
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("=" * 80)
    print("DELETING ALL VENDORS FROM VENDOR MASTER")
    print("=" * 80)
    
    # Get current count
    count_before = await db.vendors.count_documents({})
    print(f"\n📊 Current vendors: {count_before}")
    
    if count_before > 0:
        # List vendors before deletion
        vendors = await db.vendors.find({}, {"_id": 0}).to_list(1000)
        print("\n🗑️  Vendors to be deleted:")
        for vendor in vendors:
            print(f"   • {vendor.get('name', 'Unknown')} (Code: {vendor.get('code', 'N/A')})")
        
        # Delete all vendors
        result = await db.vendors.delete_many({})
        print(f"\n✅ Deleted {result.deleted_count} vendors")
    else:
        print("\n✅ No vendors to delete")
    
    # Verify
    count_after = await db.vendors.count_documents({})
    print(f"\n📊 Vendors remaining: {count_after}")
    
    print("\n" + "=" * 80)
    print("✅ ALL VENDORS DELETED!")
    print("=" * 80)
    print("\n📝 You can now add new vendors through the Masters → Vendors tab")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(delete_all_vendors())
