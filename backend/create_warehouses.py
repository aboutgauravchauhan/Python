"""
Create Remote Warehouse and Main Warehouse
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
import uuid
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def create_warehouses():
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("=" * 70)
    print("CREATING WAREHOUSES")
    print("=" * 70)
    
    warehouses = [
        {
            "id": str(uuid.uuid4()),
            "code": "WH-MAIN",
            "name": "Main Warehouse",
            "location": "Main Plant",
            "type": "MAIN",
            "capacity": 10000
        },
        {
            "id": str(uuid.uuid4()),
            "code": "WH-REMOTE",
            "name": "Remote Warehouse",
            "location": "Remote Location",
            "type": "REMOTE",
            "capacity": 5000
        }
    ]
    
    for wh in warehouses:
        await db.warehouses.insert_one(wh)
        print(f"✅ Created: {wh['name']} (Code: {wh['code']})")
    
    print("\n" + "=" * 70)
    print("✅ WAREHOUSES CREATED")
    print("=" * 70)
    
    client.close()

if __name__ == "__main__":
    asyncio.run(create_warehouses())
