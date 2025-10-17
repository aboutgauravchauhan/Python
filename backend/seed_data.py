import asyncio
import sys
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timedelta
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
db_name = os.environ['DB_NAME']

async def seed_database():
    client = AsyncIOMotorClient(mongo_url)
    db = client[db_name]
    
    print("Clearing existing data...")
    collections = await db.list_collection_names()
    for coll in collections:
        await db[coll].delete_many({})
    
    print("Seeding master data...")
    
    # Plants
    plants = [
        {"id": "plant-001", "name": "Main Manufacturing Plant", "location": "Pune, India", "created_ts": datetime.now().isoformat()}
    ]
    await db.plants.insert_many(plants)
    
    # Customers
    customers = [
        {"id": "cust-001", "name": "Maruti Suzuki", "code": "MSIL", "contact_email": "orders@maruti.com", "created_ts": datetime.now().isoformat()},
        {"id": "cust-002", "name": "Tata Motors", "code": "TATA", "contact_email": "supply@tata.com", "created_ts": datetime.now().isoformat()},
        {"id": "cust-003", "name": "Hyundai India", "code": "HYUN", "contact_email": "vendor@hyundai.com", "created_ts": datetime.now().isoformat()}
    ]
    await db.customers.insert_many(customers)
    
    # Customer Calendar (for next 60 days, exclude Sundays)
    today = datetime.now()
    cal_records = []
    for i in range(60):
        date = today + timedelta(days=i)
        for cust in customers:
            is_holiday = date.weekday() == 6  # Sunday
            cal_records.append({
                "id": f"cal-{cust['id']}-{date.strftime('%Y%m%d')}",
                "customer_id": cust['id'],
                "date": date.strftime('%Y-%m-%d'),
                "is_holiday": is_holiday,
                "holiday_name": "Sunday" if is_holiday else None
            })
    await db.customer_calendar.insert_many(cal_records)
    
    # Vendors
    vendors = [
        {"id": "vend-000", "name": "METALMAN", "code": "METALMAN", "type": "LOCAL", "lead_time_days": 1, "milk_run_freq": "DAILY", "quality_by": "METALMAN", "created_ts": datetime.now().isoformat()},
        {"id": "vend-001", "name": "Steel Works Ltd", "code": "SWL", "type": "LOCAL", "lead_time_days": 3, "milk_run_freq": "DAILY", "quality_by": "METALMAN", "created_ts": datetime.now().isoformat()},
        {"id": "vend-002", "name": "Precision Components", "code": "PREC", "type": "LOCAL", "lead_time_days": 2, "milk_run_freq": "DAILY", "quality_by": "VENDOR", "created_ts": datetime.now().isoformat()},
        {"id": "vend-003", "name": "Global Fasteners Inc", "code": "GFAS", "type": "REMOTE", "lead_time_days": 7, "milk_run_freq": "WEEKLY", "quality_by": "VENDOR", "created_ts": datetime.now().isoformat()},
        {"id": "vend-004", "name": "Auto Parts Supply", "code": "APS", "type": "LOCAL", "lead_time_days": 2, "milk_run_freq": "DAILY", "quality_by": "METALMAN", "created_ts": datetime.now().isoformat()}
    ]
    await db.vendors.insert_many(vendors)
    
    # Items (FG, SFG, RM)
    items = [
        # Finished Goods
        {"id": "item-fg-001", "part_number": "BRK-ASM-001", "description": "Brake Assembly Complete", "category": "FG", "uom": "EA", "cycle_time_hrs": 0.5, "created_ts": datetime.now().isoformat()},
        {"id": "item-fg-002", "part_number": "ENG-MOUNT-001", "description": "Engine Mounting Bracket", "category": "FG", "uom": "EA", "cycle_time_hrs": 0.3, "created_ts": datetime.now().isoformat()},
        
        # Semi-Finished Goods (can be make or buy)
        {"id": "item-sfg-001", "part_number": "BRK-PLATE-001", "description": "Brake Plate Machined", "category": "SFG", "uom": "EA", "cycle_time_hrs": 0.2, "created_ts": datetime.now().isoformat()},
        {"id": "item-sfg-002", "part_number": "BRK-CALIPER-001", "description": "Brake Caliper Housing", "category": "SFG", "uom": "EA", "cycle_time_hrs": 0.15, "created_ts": datetime.now().isoformat()},
        {"id": "item-sfg-003", "part_number": "MNT-BASE-001", "description": "Mounting Base Plate", "category": "SFG", "uom": "EA", "cycle_time_hrs": 0.1, "created_ts": datetime.now().isoformat()},
        
        # Bought-Out Parts (must purchase only)
        {"id": "item-bop-001", "part_number": "BOLT-M10-50", "description": "Bolt M10x50mm Grade 8.8", "category": "BOP", "uom": "EA", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-bop-002", "part_number": "WASHER-M10", "description": "Washer M10 Hardened", "category": "BOP", "uom": "EA", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-bop-003", "part_number": "BEARING-6205", "description": "Ball Bearing 6205-2RS", "category": "BOP", "uom": "EA", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        
        # Raw Materials - Sheet
        {"id": "item-rm-001", "part_number": "STL-SHEET-8MM", "description": "Steel Sheet 8mm CR4", "category": "RM-Sheet", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-rm-002", "part_number": "ALUM-SHEET-3MM", "description": "Aluminum Sheet 3mm 5052", "category": "RM-Sheet", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        
        # Raw Materials - Tube
        {"id": "item-rm-003", "part_number": "STL-TUBE-50MM", "description": "Steel Tube 50mm OD x 3mm", "category": "RM-Tube", "uom": "MTR", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        
        # Raw Materials - Bar
        {"id": "item-rm-004", "part_number": "ALUM-BAR-50", "description": "Aluminum Bar 50mm Round 6061", "category": "RM-Bar", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-rm-005", "part_number": "STL-BAR-25MM", "description": "Steel Bar 25mm Square EN8", "category": "RM-Bar", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()}
    ]
    await db.items.insert_many(items)
    
    # Item Vendor Sourcing
    sourcing = [
        # Brake Assembly FG - Hybrid (60% in-house, 40% outsource)
        {"id": "src-001", "item_id": "item-fg-001", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 60, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        {"id": "src-002", "item_id": "item-fg-001", "vendor_id": "vend-002", "mode": "OUTSOURCE", "sob_share_percent": 40, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        
        # Engine Mount FG - In-house 100%
        {"id": "src-003", "item_id": "item-fg-002", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        
        # SFG items - In-house (can also be outsourced)
        {"id": "src-004", "item_id": "item-sfg-001", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        {"id": "src-005", "item_id": "item-sfg-002", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        {"id": "src-006", "item_id": "item-sfg-003", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        
        # BOP items - Must be outsourced with vendor splits
        {"id": "src-007", "item_id": "item-bop-001", "vendor_id": "vend-003", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 7, "created_ts": datetime.now().isoformat()},
        {"id": "src-008", "item_id": "item-bop-002", "vendor_id": "vend-003", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 7, "created_ts": datetime.now().isoformat()},
        {"id": "src-009", "item_id": "item-bop-003", "vendor_id": "vend-002", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        
        # RM-Sheet items - Outsource with vendor splits
        {"id": "src-010", "item_id": "item-rm-001", "vendor_id": "vend-001", "mode": "OUTSOURCE", "sob_share_percent": 70, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        {"id": "src-011", "item_id": "item-rm-001", "vendor_id": "vend-003", "mode": "OUTSOURCE", "sob_share_percent": 30, "lead_time_days": 7, "created_ts": datetime.now().isoformat()},
        {"id": "src-012", "item_id": "item-rm-002", "vendor_id": "vend-004", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 2, "created_ts": datetime.now().isoformat()},
        
        # RM-Tube items - Outsource
        {"id": "src-013", "item_id": "item-rm-003", "vendor_id": "vend-001", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        
        # RM-Bar items - Outsource
        {"id": "src-014", "item_id": "item-rm-004", "vendor_id": "vend-004", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 2, "created_ts": datetime.now().isoformat()},
        {"id": "src-015", "item_id": "item-rm-005", "vendor_id": "vend-001", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()}
    ]
    await db.item_sourcing.insert_many(sourcing)
    
    # BOMs
    boms = [
        # Brake Assembly BOM
        {"id": "bom-001", "parent_item_id": "item-fg-001", "child_item_id": "item-sfg-001", "qty_per": 1, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-002", "parent_item_id": "item-fg-001", "child_item_id": "item-sfg-002", "qty_per": 2, "operation_seq": 2, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-003", "parent_item_id": "item-fg-001", "child_item_id": "item-bop-001", "qty_per": 4, "operation_seq": 3, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-004", "parent_item_id": "item-fg-001", "child_item_id": "item-bop-003", "qty_per": 2, "operation_seq": 4, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        
        # Brake Plate SFG BOM
        {"id": "bom-005", "parent_item_id": "item-sfg-001", "child_item_id": "item-rm-001", "qty_per": 2.5, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        
        # Brake Caliper SFG BOM
        {"id": "bom-006", "parent_item_id": "item-sfg-002", "child_item_id": "item-rm-004", "qty_per": 1.8, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-007", "parent_item_id": "item-sfg-002", "child_item_id": "item-bop-001", "qty_per": 2, "operation_seq": 2, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        
        # Engine Mount BOM
        {"id": "bom-008", "parent_item_id": "item-fg-002", "child_item_id": "item-sfg-003", "qty_per": 1, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-009", "parent_item_id": "item-fg-002", "child_item_id": "item-bop-001", "qty_per": 6, "operation_seq": 2, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-010", "parent_item_id": "item-fg-002", "child_item_id": "item-bop-002", "qty_per": 6, "operation_seq": 3, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        
        # Mounting Base SFG BOM
        {"id": "bom-011", "parent_item_id": "item-sfg-003", "child_item_id": "item-rm-001", "qty_per": 3.2, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-012", "parent_item_id": "item-sfg-003", "child_item_id": "item-rm-003", "qty_per": 0.5, "operation_seq": 2, "vendor_id": None, "created_ts": datetime.now().isoformat()}
    ]
    await db.boms.insert_many(boms)
    
    # Machines
    machines = [
        {"id": "mach-001", "name": "CNC Lathe 1", "code": "CNC-L1", "rated_hours_per_shift": 8, "uptime_target_percent": 85, "created_ts": datetime.now().isoformat()},
        {"id": "mach-002", "name": "CNC Lathe 2", "code": "CNC-L2", "rated_hours_per_shift": 8, "uptime_target_percent": 85, "created_ts": datetime.now().isoformat()},
        {"id": "mach-003", "name": "Milling Machine 1", "code": "MILL-1", "rated_hours_per_shift": 8, "uptime_target_percent": 80, "created_ts": datetime.now().isoformat()},
        {"id": "mach-004", "name": "Press 500T", "code": "PRSS-500", "rated_hours_per_shift": 8, "uptime_target_percent": 90, "created_ts": datetime.now().isoformat()},
        {"id": "mach-005", "name": "Assembly Line 1", "code": "ASML-1", "rated_hours_per_shift": 8, "uptime_target_percent": 95, "created_ts": datetime.now().isoformat()}
    ]
    await db.machines.insert_many(machines)
    
    # Skills
    skills = [
        {"id": "skill-001", "name": "CNC Operation", "code": "CNC-OP", "created_ts": datetime.now().isoformat()},
        {"id": "skill-002", "name": "Milling Operation", "code": "MILL-OP", "created_ts": datetime.now().isoformat()},
        {"id": "skill-003", "name": "Press Operation", "code": "PRS-OP", "created_ts": datetime.now().isoformat()},
        {"id": "skill-004", "name": "Assembly", "code": "ASM", "created_ts": datetime.now().isoformat()}
    ]
    await db.skills.insert_many(skills)
    
    # Warehouses
    warehouses = [
        {"id": "wh-001", "name": "Plant Main Warehouse", "type": "PLANT", "location": "Pune Plant", "created_ts": datetime.now().isoformat()},
        {"id": "wh-002", "name": "Remote JIT Warehouse", "type": "REMOTE_JIT", "location": "Delhi Hub", "created_ts": datetime.now().isoformat()}
    ]
    await db.warehouses.insert_many(warehouses)
    
    # Initial Inventory with safety stock
    inventory_data = [
        # FG items at Plant warehouse
        {"id": "inv-001", "warehouse_id": "wh-001", "item_id": "item-fg-001", "qty": 150, "allocated": 50, "safety_stock": 50, "reorder_point": 75, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-002", "warehouse_id": "wh-001", "item_id": "item-fg-002", "qty": 200, "allocated": 30, "safety_stock": 40, "reorder_point": 60, "last_txn_ts": datetime.now().isoformat()},
        
        # SFG items at Plant warehouse
        {"id": "inv-003", "warehouse_id": "wh-001", "item_id": "item-sfg-001", "qty": 300, "allocated": 100, "safety_stock": 80, "reorder_point": 120, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-004", "warehouse_id": "wh-001", "item_id": "item-sfg-002", "qty": 250, "allocated": 80, "safety_stock": 60, "reorder_point": 90, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-005", "warehouse_id": "wh-001", "item_id": "item-sfg-003", "qty": 180, "allocated": 40, "safety_stock": 50, "reorder_point": 75, "last_txn_ts": datetime.now().isoformat()},
        
        # BOP items at Plant warehouse
        {"id": "inv-006", "warehouse_id": "wh-001", "item_id": "item-bop-001", "qty": 5000, "allocated": 1500, "safety_stock": 1000, "reorder_point": 2000, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-007", "warehouse_id": "wh-001", "item_id": "item-bop-002", "qty": 4500, "allocated": 1000, "safety_stock": 800, "reorder_point": 1500, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-008", "warehouse_id": "wh-001", "item_id": "item-bop-003", "qty": 30, "allocated": 10, "safety_stock": 50, "reorder_point": 75, "last_txn_ts": datetime.now().isoformat()},  # Low stock
        
        # RM items at Plant warehouse
        {"id": "inv-009", "warehouse_id": "wh-001", "item_id": "item-rm-001", "qty": 800, "allocated": 200, "safety_stock": 300, "reorder_point": 450, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-010", "warehouse_id": "wh-001", "item_id": "item-rm-002", "qty": 450, "allocated": 100, "safety_stock": 150, "reorder_point": 225, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-011", "warehouse_id": "wh-001", "item_id": "item-rm-003", "qty": 120, "allocated": 30, "safety_stock": 100, "reorder_point": 150, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-012", "warehouse_id": "wh-001", "item_id": "item-rm-004", "qty": 350, "allocated": 80, "safety_stock": 120, "reorder_point": 180, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-013", "warehouse_id": "wh-001", "item_id": "item-rm-005", "qty": 280, "allocated": 60, "safety_stock": 100, "reorder_point": 150, "last_txn_ts": datetime.now().isoformat()},
        
        # Remote JIT warehouse (for remote vendors)
        {"id": "inv-014", "warehouse_id": "wh-002", "item_id": "item-bop-001", "qty": 2000, "allocated": 500, "safety_stock": 500, "reorder_point": 1000, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-015", "warehouse_id": "wh-002", "item_id": "item-rm-001", "qty": 400, "allocated": 100, "safety_stock": 200, "reorder_point": 300, "last_txn_ts": datetime.now().isoformat()}
    ]
    await db.inventory.insert_many(inventory_data)
    
    print("✓ Master data seeded successfully")
    print(f"  - {len(customers)} customers")
    print(f"  - {len(vendors)} vendors (including METALMAN)")
    print(f"  - {len(items)} items (2 FG, 3 SFG, 3 BOP, 5 RM)")
    print(f"  - {len(boms)} BOM records")
    print(f"  - {len(machines)} machines")
    print(f"  - {len(skills)} skills")
    print(f"  - {len(inventory_data)} inventory records with safety stock")
    
    client.close()

if __name__ == "__main__":
    print("Starting database seed...")
    asyncio.run(seed_database())
    print("Database seeded successfully!")
