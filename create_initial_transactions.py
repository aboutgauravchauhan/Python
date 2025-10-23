import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv
from datetime import datetime, timezone
import uuid

load_dotenv('/app/backend/.env')

async def create_initial_transactions():
    client = AsyncIOMotorClient(os.environ['MONGO_URL'])
    db = client[os.environ['DB_NAME']]
    
    # Get all inventory records
    inventory_records = await db.inventory.find({}, {"_id": 0}).to_list(1000)
    
    print(f"Found {len(inventory_records)} inventory records")
    
    transactions_to_create = []
    
    for inv in inventory_records:
        if inv['qty'] > 0:  # Only create transactions for items with positive inventory
            # Create an initial inventory transaction
            txn = {
                "id": str(uuid.uuid4()),
                "warehouse_id": inv['warehouse_id'],
                "item_id": inv['item_id'],
                "txn_type": "INITIAL",
                "txn_ref_id": "SEED_DATA",
                "qty": inv['qty'],
                "balance_qty": inv['qty'],  # Full quantity available for FIFO
                "txn_date": "2025-10-20",  # Earlier date for initial stock
                "created_ts": datetime.now(timezone.utc).isoformat()
            }
            transactions_to_create.append(txn)
    
    if transactions_to_create:
        await db.inventory_transactions.insert_many(transactions_to_create)
        print(f"Created {len(transactions_to_create)} initial inventory transactions")
    else:
        print("No transactions to create")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(create_initial_transactions())