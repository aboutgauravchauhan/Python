import asyncio
import sys
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timedelta
import os
from dotenv import load_dotenv
from pathlib import Path
import calendar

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
    
    print("Seeding master data for Honda MAIN STAND...")
    
    # Plants
    plants = [
        {"id": "plant-001", "name": "Main Manufacturing Plant", "location": "Pune, India", "created_ts": datetime.now().isoformat()}
    ]
    await db.plants.insert_many(plants)
    
    # Customers - Honda HMSI
    customers = [
        {"id": "cust-001", "name": "Honda Motorcycle & Scooter India", "code": "HMSI", "contact_email": "purchase@honda.co.in", "created_ts": datetime.now().isoformat()}
    ]
    await db.customers.insert_many(customers)
    
    # Customer Calendar (for next 60 days, exclude Sundays)
    today = datetime.now()
    cal_records = []
    for i in range(60):
        date = today + timedelta(days=i)
        is_holiday = date.weekday() == 6  # Sunday
        cal_records.append({
            "id": f"cal-cust-001-{date.strftime('%Y%m%d')}",
            "customer_id": "cust-001",
            "date": date.strftime('%Y-%m-%d'),
            "is_holiday": is_holiday,
            "holiday_name": "Sunday" if is_holiday else None
        })
    await db.customer_calendar.insert_many(cal_records)
    
    # Vendors
    vendors = [
        {"id": "vend-000", "name": "METALMAN", "code": "METALMAN", "type": "LOCAL", "lead_time_days": 1, "milk_run_freq": "DAILY", "quality_by": "METALMAN", "created_ts": datetime.now().isoformat()},
        {"id": "vend-001", "name": "Steel Works Ltd", "code": "SWL", "type": "LOCAL", "lead_time_days": 3, "milk_run_freq": "DAILY", "quality_by": "METALMAN", "created_ts": datetime.now().isoformat()},
        {"id": "vend-002", "name": "Tube Suppliers", "code": "TUBE", "type": "LOCAL", "lead_time_days": 2, "milk_run_freq": "DAILY", "quality_by": "VENDOR", "created_ts": datetime.now().isoformat()},
        {"id": "vend-003", "name": "Fasteners India", "code": "FAST", "type": "LOCAL", "lead_time_days": 2, "milk_run_freq": "WEEKLY", "quality_by": "VENDOR", "created_ts": datetime.now().isoformat()},
        {"id": "vend-004", "name": "Metal Parts Co", "code": "MPC", "type": "LOCAL", "lead_time_days": 3, "milk_run_freq": "DAILY", "quality_by": "METALMAN", "created_ts": datetime.now().isoformat()}
    ]
    await db.vendors.insert_many(vendors)
    
    # Items - Honda MAIN STAND BOM
    items = [
        # Finished Good
        {"id": "item-fg-001", "part_number": "ADJRF2F002000_00", "description": "MAIN STAND Complete Assembly", "category": "FG", "uom": "EA", "cycle_time_hrs": 0.5, "created_ts": datetime.now().isoformat()},
        
        # Semi-Finished Goods
        {"id": "item-sfg-001", "part_number": "50500-AAF-4000-20", "description": "PIVOT STAND PIPE", "category": "SFG", "uom": "EA", "cycle_time_hrs": 0.2, "created_ts": datetime.now().isoformat()},
        {"id": "item-sfg-002", "part_number": "50500-AAF-4000-24", "description": "PLATE MAIN STAND", "category": "SFG", "uom": "EA", "cycle_time_hrs": 0.15, "created_ts": datetime.now().isoformat()},
        {"id": "item-sfg-003", "part_number": "50500-AAF-4000-32", "description": "STIFFNER MAIN STAND", "category": "SFG", "uom": "EA", "cycle_time_hrs": 0.1, "created_ts": datetime.now().isoformat()},
        {"id": "item-sfg-004", "part_number": "50500-AAF-4000-33", "description": "STIFFNER A MAIN STAND", "category": "SFG", "uom": "EA", "cycle_time_hrs": 0.1, "created_ts": datetime.now().isoformat()},
        
        # Bought-Out Parts
        {"id": "item-bop-001", "part_number": "50500-AAH-H400-29", "description": "ROUND HEAD RIVET 6x15", "category": "BOP", "uom": "EA", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-bop-002", "part_number": "50500-ACL-J000-34", "description": "EXTENDED CLIP MAIN STAND", "category": "BOP", "uom": "EA", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        
        # Raw Materials - Tube
        {"id": "item-rm-tube-001", "part_number": "TUBE-ERW-21.7", "description": "ERW Tube Ø21.7 Round", "category": "RM-Tube", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-rm-tube-002", "part_number": "TUBE-CEW-65", "description": "CEW Tube Ø65 as per IS:3074", "category": "RM-Tube", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        
        # Raw Materials - Sheet
        {"id": "item-rm-sheet-001", "part_number": "SHEET-CRCS-D-3", "description": "CRCS-D Sheet 3mm", "category": "RM-Sheet", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-rm-sheet-002", "part_number": "SHEET-CRCS-DD-2", "description": "CRCS-DD Sheet 2mm", "category": "RM-Sheet", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-rm-sheet-003", "part_number": "SHEET-CRCA-D-3.2", "description": "CRCA-D Sheet 3.2mm", "category": "RM-Sheet", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-rm-sheet-004", "part_number": "SHEET-CRCS-D-2.3", "description": "CRCS-D Sheet 2.3mm", "category": "RM-Sheet", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        {"id": "item-rm-sheet-005", "part_number": "SHEET-HRCS-4", "description": "HRCS Sheet 4mm", "category": "RM-Sheet", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()},
        
        # Raw Materials - Bar
        {"id": "item-rm-bar-001", "part_number": "BAR-1010-HR-26", "description": "1010-HR Bar Ø26mm Round", "category": "RM-Bar", "uom": "KG", "cycle_time_hrs": 0, "created_ts": datetime.now().isoformat()}
    ]
    await db.items.insert_many(items)
    
    # Item Vendor Sourcing
    sourcing = [
        # FG - MAIN STAND (In-house 100%)
        {"id": "src-001", "item_id": "item-fg-001", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        
        # SFG items - In-house
        {"id": "src-002", "item_id": "item-sfg-001", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        {"id": "src-003", "item_id": "item-sfg-002", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        {"id": "src-004", "item_id": "item-sfg-003", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        {"id": "src-005", "item_id": "item-sfg-004", "vendor_id": "vend-000", "mode": "INHOUSE", "sob_share_percent": 100, "lead_time_days": 1, "created_ts": datetime.now().isoformat()},
        
        # BOP items - Outsource
        {"id": "src-006", "item_id": "item-bop-001", "vendor_id": "vend-003", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 2, "created_ts": datetime.now().isoformat()},
        {"id": "src-007", "item_id": "item-bop-002", "vendor_id": "vend-004", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        
        # RM-Tube - Outsource with vendor splits
        {"id": "src-008", "item_id": "item-rm-tube-001", "vendor_id": "vend-002", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 2, "created_ts": datetime.now().isoformat()},
        {"id": "src-009", "item_id": "item-rm-tube-002", "vendor_id": "vend-002", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 2, "created_ts": datetime.now().isoformat()},
        
        # RM-Sheet - Outsource
        {"id": "src-010", "item_id": "item-rm-sheet-001", "vendor_id": "vend-001", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        {"id": "src-011", "item_id": "item-rm-sheet-002", "vendor_id": "vend-001", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        {"id": "src-012", "item_id": "item-rm-sheet-003", "vendor_id": "vend-001", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        {"id": "src-013", "item_id": "item-rm-sheet-004", "vendor_id": "vend-001", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        {"id": "src-014", "item_id": "item-rm-sheet-005", "vendor_id": "vend-001", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 3, "created_ts": datetime.now().isoformat()},
        
        # RM-Bar - Outsource
        {"id": "src-015", "item_id": "item-rm-bar-001", "vendor_id": "vend-003", "mode": "OUTSOURCE", "sob_share_percent": 100, "lead_time_days": 2, "created_ts": datetime.now().isoformat()}
    ]
    await db.item_sourcing.insert_many(sourcing)
    
    # BOMs - Honda MAIN STAND
    boms = [
        # Level 0 -> Level 1 (FG -> SFG/BOP)
        {"id": "bom-001", "parent_item_id": "item-fg-001", "child_item_id": "item-sfg-001", "qty_per": 1, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-002", "parent_item_id": "item-fg-001", "child_item_id": "item-sfg-002", "qty_per": 1, "operation_seq": 2, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-003", "parent_item_id": "item-fg-001", "child_item_id": "item-bop-001", "qty_per": 2, "operation_seq": 3, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-004", "parent_item_id": "item-fg-001", "child_item_id": "item-sfg-003", "qty_per": 2, "operation_seq": 4, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-005", "parent_item_id": "item-fg-001", "child_item_id": "item-sfg-004", "qty_per": 1, "operation_seq": 5, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        {"id": "bom-006", "parent_item_id": "item-fg-001", "child_item_id": "item-bop-002", "qty_per": 1, "operation_seq": 6, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        
        # Level 1 -> Level 2 (SFG -> RM)
        # PIVOT STAND PIPE uses Tube
        {"id": "bom-007", "parent_item_id": "item-sfg-001", "child_item_id": "item-rm-tube-001", "qty_per": 0.906, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        
        # PLATE MAIN STAND uses Sheet
        {"id": "bom-008", "parent_item_id": "item-sfg-002", "child_item_id": "item-rm-sheet-001", "qty_per": 1.1, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        
        # STIFFNER uses Sheet
        {"id": "bom-009", "parent_item_id": "item-sfg-003", "child_item_id": "item-rm-sheet-004", "qty_per": 0.34, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()},
        
        # STIFFNER A uses Sheet
        {"id": "bom-010", "parent_item_id": "item-sfg-004", "child_item_id": "item-rm-sheet-005", "qty_per": 0.085, "operation_seq": 1, "vendor_id": None, "created_ts": datetime.now().isoformat()}
    ]
    await db.boms.insert_many(boms)
    
    # Machines
    machines = [
        {"id": "mach-001", "name": "Welding Station 1", "code": "WLD-1", "rated_hours_per_shift": 8, "uptime_target_percent": 85, "created_ts": datetime.now().isoformat()},
        {"id": "mach-002", "name": "Press Machine 1", "code": "PRS-1", "rated_hours_per_shift": 8, "uptime_target_percent": 90, "created_ts": datetime.now().isoformat()},
        {"id": "mach-003", "name": "Bending Machine 1", "code": "BND-1", "rated_hours_per_shift": 8, "uptime_target_percent": 85, "created_ts": datetime.now().isoformat()},
        {"id": "mach-004", "name": "Assembly Line 1", "code": "ASM-1", "rated_hours_per_shift": 8, "uptime_target_percent": 95, "created_ts": datetime.now().isoformat()}
    ]
    await db.machines.insert_many(machines)
    
    # Skills
    skills = [
        {"id": "skill-001", "name": "Welding", "code": "WLD", "created_ts": datetime.now().isoformat()},
        {"id": "skill-002", "name": "Press Operation", "code": "PRS", "created_ts": datetime.now().isoformat()},
        {"id": "skill-003", "name": "Bending", "code": "BND", "created_ts": datetime.now().isoformat()},
        {"id": "skill-004", "name": "Assembly", "code": "ASM", "created_ts": datetime.now().isoformat()}
    ]
    await db.skills.insert_many(skills)
    
    # Warehouses
    warehouses = [
        {"id": "wh-001", "name": "Plant Main Warehouse", "type": "PLANT", "location": "Pune Plant", "created_ts": datetime.now().isoformat()}
    ]
    await db.warehouses.insert_many(warehouses)
    
    # Calculate one day inventory for 25000 units per month
    # Assuming 26 working days in October
    daily_demand = 25000 / 26  # ~962 units per day
    
    # Initial Inventory - Safety stock = 1 day demand
    inventory_data = [
        # FG - MAIN STAND (1 day inventory)
        {"id": "inv-001", "warehouse_id": "wh-001", "item_id": "item-fg-001", "qty": 962, "allocated": 0, "safety_stock": 962, "reorder_point": 1443, "last_txn_ts": datetime.now().isoformat()},
        
        # SFG items (2 days inventory for buffer)
        {"id": "inv-002", "warehouse_id": "wh-001", "item_id": "item-sfg-001", "qty": 1924, "allocated": 0, "safety_stock": 962, "reorder_point": 1443, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-003", "warehouse_id": "wh-001", "item_id": "item-sfg-002", "qty": 1924, "allocated": 0, "safety_stock": 962, "reorder_point": 1443, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-004", "warehouse_id": "wh-001", "item_id": "item-sfg-003", "qty": 3848, "allocated": 0, "safety_stock": 1924, "reorder_point": 2886, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-005", "warehouse_id": "wh-001", "item_id": "item-sfg-004", "qty": 1924, "allocated": 0, "safety_stock": 962, "reorder_point": 1443, "last_txn_ts": datetime.now().isoformat()},
        
        # BOP items (5 days inventory)
        {"id": "inv-006", "warehouse_id": "wh-001", "item_id": "item-bop-001", "qty": 9620, "allocated": 0, "safety_stock": 1924, "reorder_point": 4810, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-007", "warehouse_id": "wh-001", "item_id": "item-bop-002", "qty": 4810, "allocated": 0, "safety_stock": 962, "reorder_point": 2405, "last_txn_ts": datetime.now().isoformat()},
        
        # RM items (3 days inventory in KG)
        {"id": "inv-008", "warehouse_id": "wh-001", "item_id": "item-rm-tube-001", "qty": 2613, "allocated": 0, "safety_stock": 871, "reorder_point": 1741, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-009", "warehouse_id": "wh-001", "item_id": "item-rm-tube-002", "qty": 0, "allocated": 0, "safety_stock": 100, "reorder_point": 200, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-010", "warehouse_id": "wh-001", "item_id": "item-rm-sheet-001", "qty": 3172, "allocated": 0, "safety_stock": 1057, "reorder_point": 2115, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-011", "warehouse_id": "wh-001", "item_id": "item-rm-sheet-002", "qty": 0, "allocated": 0, "safety_stock": 100, "reorder_point": 200, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-012", "warehouse_id": "wh-001", "item_id": "item-rm-sheet-003", "qty": 0, "allocated": 0, "safety_stock": 100, "reorder_point": 200, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-013", "warehouse_id": "wh-001", "item_id": "item-rm-sheet-004", "qty": 980, "allocated": 0, "safety_stock": 327, "reorder_point": 653, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-014", "warehouse_id": "wh-001", "item_id": "item-rm-sheet-005", "qty": 245, "allocated": 0, "safety_stock": 82, "reorder_point": 164, "last_txn_ts": datetime.now().isoformat()},
        {"id": "inv-015", "warehouse_id": "wh-001", "item_id": "item-rm-bar-001", "qty": 0, "allocated": 0, "safety_stock": 50, "reorder_point": 100, "last_txn_ts": datetime.now().isoformat()}
    ]
    await db.inventory.insert_many(inventory_data)
    
    print("✓ Master data seeded successfully for Honda MAIN STAND")
    print(f"  - {len(customers)} customer: Honda HMSI")
    print(f"  - {len(vendors)} vendors (including METALMAN)")
    print(f"  - {len(items)} items (1 FG: MAIN STAND, 4 SFG, 2 BOP, 9 RM)")
    print(f"  - {len(boms)} BOM records (Honda MAIN STAND structure)")
    print(f"  - {len(machines)} machines")
    print(f"  - {len(skills)} skills")
    print(f"  - {len(inventory_data)} inventory records (safety stock = 1 day demand)")
    print(f"  - Daily demand: {daily_demand:.0f} units/day for 25000 units/month")
    
    client.close()

if __name__ == "__main__":
    print("Starting Honda MAIN STAND database seed...")
    asyncio.run(seed_database())
    print("Database seeded successfully!")
