from fastapi import FastAPI, APIRouter, HTTPException, Body
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
from collections import defaultdict
import calendar

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# ============ MODELS ============

class Plant(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    location: str
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Customer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    code: str
    contact_email: Optional[str] = None
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CustomerCalendar(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    date: str  # YYYY-MM-DD
    is_holiday: bool
    holiday_name: Optional[str] = None

class Vendor(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    code: str
    type: str  # LOCAL/REMOTE
    lead_time_days: int
    milk_run_freq: Optional[str] = None  # DAILY/WEEKLY/BIWEEKLY
    quality_by: str  # VENDOR/METALMAN
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Item(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    part_number: str
    description: str
    category: str  # RM/SFG/FG
    uom: str
    cycle_time_hrs: Optional[float] = 0.0
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ItemVendorSourcing(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    item_id: str
    vendor_id: Optional[str] = None  # Optional for INHOUSE mode
    mode: str  # INHOUSE/OUTSOURCE/HYBRID
    sob_share_percent: float
    lead_time_days: int
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BOM(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    parent_item_id: str
    child_item_id: str
    qty_per: float
    operation_seq: int
    vendor_id: Optional[str] = None
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Machine(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    code: str
    rated_hours_per_shift: float
    uptime_target_percent: float
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Skill(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    code: str
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Manpower(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    employee_id: str
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ManpowerSkill(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    manpower_id: str
    skill_id: str
    level: int  # 1-5
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Warehouse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    type: str  # PLANT/REMOTE_JIT
    location: str
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Transaction Models
class CustomerMonthlySchedule(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    item_id: str
    month_year: Optional[str] = None  # YYYY-MM (backward compatibility)
    start_date: Optional[str] = None  # YYYY-MM-DD
    end_date: Optional[str] = None  # YYYY-MM-DD
    qty: int
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DailyDemand(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    item_id: str
    demand_date: str  # YYYY-MM-DD
    qty: float
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MrpRequirement(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    item_id: str
    need_date: str
    qty: float
    level: int
    parent_item_id: Optional[str] = None
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PurchaseOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    po_number: str
    vendor_id: str
    item_id: str
    order_date: str
    need_date: str
    qty: float
    status: str  # DRAFT/SENT/CONFIRMED/RECEIVED
    sob_tag: str
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ProductionOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    wo_number: str
    item_id: str
    prod_date: str
    plan_qty: float
    machine_id: Optional[str] = None
    skill_id: Optional[str] = None
    status: str  # PLANNED/RUNNING/COMPLETED
    good_qty: Optional[float] = 0
    scrap_qty: Optional[float] = 0
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Inventory(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    warehouse_id: str
    item_id: str
    qty: float
    allocated: Optional[float] = 0
    safety_stock: Optional[float] = 0
    reorder_point: Optional[float] = 0
    last_txn_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class GRN(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    grn_number: str
    vendor_id: str
    item_id: str
    po_id: Optional[str] = None
    qty: float
    warehouse_id: str
    qa_status: str  # PENDING/APPROVED/REJECTED
    qa_remarks: Optional[str] = None
    received_date: str  # YYYY-MM-DD
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class InventoryTransaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    warehouse_id: str
    item_id: str
    txn_type: str  # GRN/PRODUCTION/DISPATCH/ADJUSTMENT
    txn_ref_id: str  # Reference to GRN/WO/Invoice ID
    qty: float  # Positive for credit, negative for debit
    balance_qty: float  # Remaining qty for FIFO tracking
    txn_date: str  # YYYY-MM-DD
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Dispatch(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    invoice_number: str
    customer_id: str
    item_id: str
    dispatch_date: str  # YYYY-MM-DD
    qty: float
    bom_consumed: Optional[Dict] = {}  # {item_id: qty_consumed}
    status: str  # DRAFT/DISPATCHED
    warehouse_id: str
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class VendorShipment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    shipment_number: str
    po_id: str
    vendor_id: str
    item_id: str
    qty: float
    shipment_status: str  # READY_FOR_PICKUP/IN_TRANSIT/RECEIVED
    ready_date: Optional[str] = None  # YYYY-MM-DD
    pickup_date: Optional[str] = None  # YYYY-MM-DD
    received_date: Optional[str] = None  # YYYY-MM-DD
    warehouse_id: str

class ManualTransaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    movement_type: str  # 101, 501, 531, 711, 201, 261, 601, 551, 311, 312
    item_id: str
    warehouse_id: str
    qty: float
    reference: Optional[str] = None
    remarks: Optional[str] = None
    txn_date: str  # YYYY-MM-DD
    to_warehouse_id: Optional[str] = None  # For transfer movements (311/312)
    vendor_id: Optional[str] = None  # For receipts from vendor
    customer_id: Optional[str] = None  # For customer returns
    cost_center: Optional[str] = None  # For cost center issues
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# User Management Models
class Permission(BaseModel):
    view: bool = False
    create: bool = False
    edit: bool = False
    delete: bool = False

class RolePermissions(BaseModel):
    schedule: Permission = Permission()
    demand: Permission = Permission()
    mrp: Permission = Permission()
    procurement: Permission = Permission()
    shipment: Permission = Permission()
    grn: Permission = Permission()
    production: Permission = Permission()
    dispatch: Permission = Permission()
    inventory: Permission = Permission()
    transactions: Permission = Permission()
    masters: Permission = Permission()

class Role(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: Optional[str] = None
    is_default: bool = False  # True for predefined roles (Admin, Planner, etc.)
    permissions: RolePermissions = RolePermissions()
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    email: str
    password_hash: Optional[str] = None  # Store hashed password
    role_id: str
    is_active: bool = True
    created_ts: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_login: Optional[datetime] = None

# ============ MASTER DATA CRUD APIs ============

@api_router.get("/")
async def root():
    return {"message": "Mini-ERP API", "version": "1.0"}

# Plants
@api_router.post("/plants", response_model=Plant)
async def create_plant(plant: Plant):
    doc = plant.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.plants.insert_one(doc)
    return plant

@api_router.get("/plants", response_model=List[Plant])
async def get_plants():
    plants = await db.plants.find({}, {"_id": 0}).to_list(1000)
    for p in plants:
        if isinstance(p.get('created_ts'), str):
            p['created_ts'] = datetime.fromisoformat(p['created_ts'])
    return plants

# Customers
@api_router.post("/customers", response_model=Customer)
async def create_customer(customer: Customer):
    doc = customer.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.customers.insert_one(doc)
    return customer

@api_router.get("/customers", response_model=List[Customer])
async def get_customers():
    customers = await db.customers.find({}, {"_id": 0}).to_list(1000)
    for c in customers:
        if isinstance(c.get('created_ts'), str):
            c['created_ts'] = datetime.fromisoformat(c['created_ts'])
    return customers

# Vendors
@api_router.post("/vendors", response_model=Vendor)
async def create_vendor(vendor: Vendor):
    doc = vendor.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.vendors.insert_one(doc)
    return vendor

@api_router.get("/vendors", response_model=List[Vendor])
async def get_vendors():
    vendors = await db.vendors.find({}, {"_id": 0}).to_list(1000)
    for v in vendors:
        if isinstance(v.get('created_ts'), str):
            v['created_ts'] = datetime.fromisoformat(v['created_ts'])
    return vendors

@api_router.delete("/vendors/{vendor_id}")
async def delete_vendor(vendor_id: str):
    """Delete a vendor"""
    # Check if vendor exists
    vendor = await db.vendors.find_one({"id": vendor_id}, {"_id": 0})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    
    # Check if vendor is used in any POs
    po_count = await db.purchase_orders.count_documents({"vendor_id": vendor_id})
    if po_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete vendor. {po_count} purchase order(s) reference this vendor")
    
    # Check if vendor is used in sourcing
    sourcing_count = await db.item_sourcing.count_documents({"vendor_id": vendor_id})
    if sourcing_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete vendor. {sourcing_count} item sourcing record(s) reference this vendor")
    
    # Delete vendor
    await db.vendors.delete_one({"id": vendor_id})
    return {"message": "Vendor deleted successfully"}

# Items
@api_router.post("/items", response_model=Item)
async def create_item(item: Item):
    doc = item.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.items.insert_one(doc)
    return item

@api_router.get("/items", response_model=List[Item])
async def get_items():
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    for i in items:
        if isinstance(i.get('created_ts'), str):
            i['created_ts'] = datetime.fromisoformat(i['created_ts'])
    return items

# Item Vendor Sourcing
@api_router.post("/item-sourcing", response_model=ItemVendorSourcing)
async def create_item_sourcing(sourcing: ItemVendorSourcing):
    doc = sourcing.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.item_sourcing.insert_one(doc)
    return sourcing

@api_router.get("/item-sourcing", response_model=List[ItemVendorSourcing])
async def get_item_sourcing():
    sourcing = await db.item_sourcing.find({}, {"_id": 0}).to_list(1000)
    for s in sourcing:
        if isinstance(s.get('created_ts'), str):
            s['created_ts'] = datetime.fromisoformat(s['created_ts'])
    return sourcing

@api_router.get("/item-sourcing/item/{item_id}", response_model=List[ItemVendorSourcing])
async def get_item_sourcing_by_item(item_id: str):
    sourcing = await db.item_sourcing.find({"item_id": item_id}, {"_id": 0}).to_list(1000)
    for s in sourcing:
        if isinstance(s.get('created_ts'), str):
            s['created_ts'] = datetime.fromisoformat(s['created_ts'])
    return sourcing

@api_router.put("/item-sourcing/{sourcing_id}")
async def update_item_sourcing(sourcing_id: str, sourcing_update: dict = Body(...)):
    result = await db.item_sourcing.update_one(
        {"id": sourcing_id},
        {"$set": sourcing_update}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Sourcing not found")
    return {"status": "success", "message": "Sourcing updated"}

@api_router.delete("/item-sourcing/{sourcing_id}")
async def delete_item_sourcing(sourcing_id: str):
    result = await db.item_sourcing.delete_one({"id": sourcing_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Sourcing not found")
    return {"status": "success", "message": "Sourcing deleted"}

# BOMs
@api_router.post("/boms", response_model=BOM)
async def create_bom(bom: BOM):
    # Validate that parent item can have a BOM (only FG and SFG)
    parent_item = await db.items.find_one({"id": bom.parent_item_id}, {"_id": 0})
    if not parent_item:
        raise HTTPException(status_code=404, detail="Parent item not found")
    
    parent_category = parent_item.get('category')
    if parent_category not in ['FG', 'SFG']:
        raise HTTPException(
            status_code=400,
            detail=f"Only FG (Finished Goods) and SFG (Semi-Finished Goods) items can have BOMs. {parent_item.get('part_number')} is {parent_category}."
        )
    
    doc = bom.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.boms.insert_one(doc)
    return bom

@api_router.get("/boms", response_model=List[BOM])
async def get_boms():
    boms = await db.boms.find({}, {"_id": 0}).to_list(1000)
    for b in boms:
        if isinstance(b.get('created_ts'), str):
            b['created_ts'] = datetime.fromisoformat(b['created_ts'])
    return boms

@api_router.get("/boms/parent/{parent_id}", response_model=List[BOM])
async def get_bom_by_parent(parent_id: str):
    boms = await db.boms.find({"parent_item_id": parent_id}, {"_id": 0}).to_list(1000)
    for b in boms:
        if isinstance(b.get('created_ts'), str):
            b['created_ts'] = datetime.fromisoformat(b['created_ts'])
    return boms

@api_router.put("/boms/{bom_id}")
async def update_bom(bom_id: str, bom_update: dict = Body(...)):
    result = await db.boms.update_one(
        {"id": bom_id},
        {"$set": bom_update}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="BOM not found")
    return {"status": "success", "message": "BOM updated"}

@api_router.delete("/boms/{bom_id}")
async def delete_bom(bom_id: str):
    result = await db.boms.delete_one({"id": bom_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="BOM not found")
    return {"status": "success", "message": "BOM deleted"}

# Machines
@api_router.post("/machines", response_model=Machine)
async def create_machine(machine: Machine):
    doc = machine.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.machines.insert_one(doc)
    return machine

@api_router.get("/machines", response_model=List[Machine])
async def get_machines():
    machines = await db.machines.find({}, {"_id": 0}).to_list(1000)
    for m in machines:
        if isinstance(m.get('created_ts'), str):
            m['created_ts'] = datetime.fromisoformat(m['created_ts'])
    return machines

# Skills
@api_router.post("/skills", response_model=Skill)
async def create_skill(skill: Skill):
    doc = skill.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.skills.insert_one(doc)
    return skill

@api_router.get("/skills", response_model=List[Skill])
async def get_skills():
    skills = await db.skills.find({}, {"_id": 0}).to_list(1000)
    for s in skills:
        if isinstance(s.get('created_ts'), str):
            s['created_ts'] = datetime.fromisoformat(s['created_ts'])
    return skills

# ============ CORE WORKFLOW APIs ============

# Inventory APIs
@api_router.get("/inventory")
async def get_inventory():
    """Get inventory with dynamic safety stock and status based on daily demand"""
    inv = await db.inventory.find({}, {"_id": 0}).to_list(1000)
    
    # Get all daily demands (for FG items from customer schedules)
    daily_demands = await db.daily_demand.find({}, {"_id": 0}).to_list(10000)
    
    # Calculate average daily demand per item from customer schedules
    item_demand_from_schedule = defaultdict(list)
    for dd in daily_demands:
        item_demand_from_schedule[dd['item_id']].append(dd['qty'])
    
    # Get MRP requirements (for all items including SFG, RM, BOP)
    mrp_requirements = await db.mrp_requirements.find({}, {"_id": 0}).to_list(10000)
    
    # Calculate average daily demand per item from MRP
    item_demand_from_mrp = defaultdict(list)
    for mrp in mrp_requirements:
        item_demand_from_mrp[mrp['item_id']].append(mrp['qty'])
    
    # Combine demand calculations
    avg_daily_demand = {}
    
    # For items with customer demand (FG items), use that
    for item_id, demands in item_demand_from_schedule.items():
        avg_daily_demand[item_id] = sum(demands) / len(demands) if demands else 0
    
    # For items without customer demand, use MRP requirements
    for item_id, demands in item_demand_from_mrp.items():
        if item_id not in avg_daily_demand:
            avg_daily_demand[item_id] = sum(demands) / len(demands) if demands else 0
    
    # Enhance inventory with dynamic calculations
    for i in inv:
        if isinstance(i.get('last_txn_ts'), str):
            i['last_txn_ts'] = datetime.fromisoformat(i['last_txn_ts'])
        
        item_id = i['item_id']
        current_qty = i['qty']
        daily_demand = avg_daily_demand.get(item_id, 0)
        
        # Dynamic safety stock = 1 day demand
        i['safety_stock'] = daily_demand
        i['daily_demand'] = daily_demand
        
        # Calculate days of stock available
        if daily_demand > 0:
            days_of_stock = current_qty / daily_demand
            i['days_of_stock'] = round(days_of_stock, 2)
            
            # Determine status
            if days_of_stock >= 5:
                i['status'] = 'EXCESS'
            elif days_of_stock > 2:
                i['status'] = 'OVERSTOCK'
            elif days_of_stock >= 2:
                i['status'] = 'OK'
            elif days_of_stock >= 1:
                i['status'] = 'LOW'
            else:
                i['status'] = 'CRITICAL_LOW'
        else:
            i['days_of_stock'] = 0
            i['status'] = 'NO_DEMAND'
        
        # Reorder point = 2 days demand
        i['reorder_point'] = daily_demand * 2
    
    return inv

@api_router.post("/inventory", response_model=Inventory)
async def create_inventory(inventory: Inventory):
    doc = inventory.model_dump()
    doc['last_txn_ts'] = doc['last_txn_ts'].isoformat()
    await db.inventory.insert_one(doc)
    return inventory

# Warehouses
@api_router.get("/warehouses", response_model=List[Warehouse])
async def get_warehouses():
    whs = await db.warehouses.find({}, {"_id": 0}).to_list(1000)
    for w in whs:
        if isinstance(w.get('created_ts'), str):
            w['created_ts'] = datetime.fromisoformat(w['created_ts'])
    return whs

@api_router.post("/warehouses", response_model=Warehouse)
async def create_warehouse(warehouse: Warehouse):
    doc = warehouse.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.warehouses.insert_one(doc)
    return warehouse

# ============ VENDOR SHIPMENT TRACKING APIs ============

@api_router.post("/vendor-shipment/generate-number")
async def generate_shipment_number():
    """Generate auto shipment number in format SHP-YYYYMMDD-XXX"""
    from datetime import date
    today = date.today().strftime("%Y%m%d")
    
    # Count today's shipments
    count = await db.vendor_shipments.count_documents({
        "shipment_number": {"$regex": f"^SHP-{today}-"}
    })
    
    next_num = str(count + 1).zfill(3)
    shipment_number = f"SHP-{today}-{next_num}"
    
    return {"shipment_number": shipment_number}

@api_router.get("/vendor-shipment/po-items/{po_id}")
async def get_po_items_for_shipment(po_id: str):
    """Get items from a specific PO for shipment creation"""
    po = await db.purchase_orders.find_one({"id": po_id}, {"_id": 0})
    if not po:
        raise HTTPException(status_code=404, detail="Purchase Order not found")
    
    # Get item details
    item = await db.items.find_one({"id": po['item_id']}, {"_id": 0})
    
    # Get vendor details
    vendor = await db.vendors.find_one({"id": po['vendor_id']}, {"_id": 0})
    
    return {
        "po_id": po['id'],
        "po_number": po.get('po_number', po['id'][:8]),
        "item_id": po['item_id'],
        "item_part_number": item['part_number'] if item else "Unknown",
        "item_description": item['description'] if item else "Unknown",
        "vendor_id": po['vendor_id'],
        "vendor_name": vendor['name'] if vendor else "Unknown",
        "qty": po.get('qty', po.get('qty_to_procure', 0)),
        "delivery_date": po.get('delivery_date', '')
    }

@api_router.post("/vendor-shipment/create", response_model=VendorShipment)
async def create_vendor_shipment(shipment: VendorShipment):
    """Create a new vendor shipment entry and reallocate shortfall if quantity < PO quantity"""
    doc = shipment.model_dump()
    # Handle created_ts - add if not present
    if 'created_ts' in doc and doc['created_ts']:
        doc['created_ts'] = doc['created_ts'].isoformat() if hasattr(doc['created_ts'], 'isoformat') else doc['created_ts']
    else:
        doc['created_ts'] = datetime.now(timezone.utc).isoformat()
    await db.vendor_shipments.insert_one(doc)
    
    # Check if shipment quantity is less than PO quantity
    po = await db.purchase_orders.find_one({"id": shipment.po_id}, {"_id": 0})
    if po and shipment.qty < po['qty']:
        shortfall = po['qty'] - shipment.qty
        print(f"Shortfall detected: {shortfall} units for item {po['item_id']}")
        
        # Find other vendors for this item from item_sourcing (excluding current vendor)
        sourcing_list = await db.item_sourcing.find({
            "item_id": po['item_id'],
            "vendor_id": {"$ne": shipment.vendor_id},  # Exclude current vendor
            "mode": {"$in": ["OUTSOURCE", "HYBRID"]}
        }, {"_id": 0}).to_list(100)
        
        if sourcing_list:
            # Equal split among remaining vendors
            qty_per_vendor = shortfall / len(sourcing_list)
            
            # Get existing PO numbers to ensure uniqueness
            existing_pos = await db.purchase_orders.find({}, {"_id": 0, "po_number": 1}).to_list(1000)
            existing_po_numbers = set(p['po_number'] for p in existing_pos if 'po_number' in p)
            
            # Find highest PO number
            po_counter = 1
            if existing_po_numbers:
                for po_num in existing_po_numbers:
                    if po_num.startswith("PO-"):
                        try:
                            num = int(po_num.split("-")[1])
                            po_counter = max(po_counter, num + 1)
                        except:
                            pass
            
            reallocation_pos = []
            for sourcing in sourcing_list:
                # Generate unique PO number
                po_number = f"PO-{po_counter:06d}"
                while po_number in existing_po_numbers:
                    po_counter += 1
                    po_number = f"PO-{po_counter:06d}"
                
                # Create new PO with same dates as original
                new_po = {
                    "id": str(uuid.uuid4()),
                    "po_number": po_number,
                    "vendor_id": sourcing['vendor_id'],
                    "item_id": po['item_id'],
                    "order_date": po['order_date'],
                    "need_date": po['need_date'],
                    "qty": round(qty_per_vendor, 2),
                    "status": "REALLOCATED",
                    "sob_tag": f"Reallocated from {shipment.vendor_id}",
                    "created_ts": datetime.now(timezone.utc).isoformat()
                }
                reallocation_pos.append(new_po)
                existing_po_numbers.add(po_number)
                po_counter += 1
            
            if reallocation_pos:
                await db.purchase_orders.insert_many(reallocation_pos)
                print(f"Created {len(reallocation_pos)} reallocation POs for {shortfall} units")
    
    return shipment

@api_router.get("/vendor-shipment", response_model=List[VendorShipment])
async def get_vendor_shipments():
    """Get all vendor shipment records"""
    shipments = await db.vendor_shipments.find({}, {"_id": 0}).to_list(1000)
    for s in shipments:
        if isinstance(s.get('created_ts'), str):
            s['created_ts'] = datetime.fromisoformat(s['created_ts'])
    return shipments

@api_router.post("/vendor-shipment/{shipment_id}/mark-ready")
async def mark_shipment_ready(shipment_id: str, ready_date: str):
    """Mark shipment as ready for pickup"""
    shipment = await db.vendor_shipments.find_one({"id": shipment_id}, {"_id": 0})
    if not shipment:
        raise HTTPException(status_code=404, detail="Shipment not found")
    
    await db.vendor_shipments.update_one(
        {"id": shipment_id},
        {"$set": {
            "shipment_status": "READY_FOR_PICKUP",
            "ready_date": ready_date
        }}
    )
    
    return {"message": "Shipment marked as ready for pickup", "ready_date": ready_date}

@api_router.post("/vendor-shipment/{shipment_id}/mark-in-transit")
async def mark_shipment_in_transit(shipment_id: str, pickup_date: str):
    """Mark shipment as in transit"""
    shipment = await db.vendor_shipments.find_one({"id": shipment_id}, {"_id": 0})
    if not shipment:
        raise HTTPException(status_code=404, detail="Shipment not found")
    
    if shipment['shipment_status'] != 'READY_FOR_PICKUP':
        raise HTTPException(status_code=400, detail="Shipment must be ready for pickup first")
    
    await db.vendor_shipments.update_one(
        {"id": shipment_id},
        {"$set": {
            "shipment_status": "IN_TRANSIT",
            "pickup_date": pickup_date
        }}
    )
    
    return {"message": "Shipment marked as in transit", "pickup_date": pickup_date}

@api_router.post("/vendor-shipment/{shipment_id}/mark-received")
async def mark_shipment_received(shipment_id: str, received_date: str, create_grn: bool = True):
    """Mark shipment as received and optionally create GRN"""
    shipment = await db.vendor_shipments.find_one({"id": shipment_id}, {"_id": 0})
    if not shipment:
        raise HTTPException(status_code=404, detail="Shipment not found")
    
    if shipment['shipment_status'] != 'IN_TRANSIT':
        raise HTTPException(status_code=400, detail="Shipment must be in transit first")
    
    grn_id = None
    
    if create_grn:
        # Auto-create GRN when shipment is received
        grn_number = f"GRN-{shipment['shipment_number']}"
        grn = {
            "id": str(uuid.uuid4()),
            "grn_number": grn_number,
            "vendor_id": shipment['vendor_id'],
            "item_id": shipment['item_id'],
            "po_id": shipment['po_id'],
            "qty": shipment['qty'],
            "warehouse_id": shipment['warehouse_id'],
            "qa_status": "PENDING",
            "qa_remarks": None,
            "received_date": received_date,
            "created_ts": datetime.now(timezone.utc).isoformat()
        }
        await db.grn.insert_one(grn)
        grn_id = grn['id']
    
    await db.vendor_shipments.update_one(
        {"id": shipment_id},
        {"$set": {
            "shipment_status": "RECEIVED",
            "received_date": received_date,
            "grn_id": grn_id
        }}
    )
    
    return {
        "message": "Shipment marked as received",
        "received_date": received_date,
        "grn_created": create_grn,
        "grn_id": grn_id
    }

# ============ GRN (Goods Receipt Note) APIs ============

@api_router.post("/grn/create", response_model=GRN)
async def create_grn(grn: GRN):
    """Create a new GRN entry for goods receipt"""
    doc = grn.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.grn.insert_one(doc)
    return grn

@api_router.get("/grn", response_model=List[GRN])
async def get_grns():
    """Get all GRN records"""
    grns = await db.grn.find({}, {"_id": 0}).to_list(1000)
    for g in grns:
        if isinstance(g.get('created_ts'), str):
            g['created_ts'] = datetime.fromisoformat(g['created_ts'])
    return grns

@api_router.post("/grn/{grn_id}/qa-approve")
async def approve_grn_qa(grn_id: str, remarks: Optional[str] = None):
    """Approve QA inspection and add to inventory with FIFO transaction"""
    grn = await db.grn.find_one({"id": grn_id}, {"_id": 0})
    if not grn:
        raise HTTPException(status_code=404, detail="GRN not found")
    
    if grn['qa_status'] != 'PENDING':
        raise HTTPException(status_code=400, detail="GRN already processed")
    
    # Update GRN status
    await db.grn.update_one(
        {"id": grn_id},
        {"$set": {"qa_status": "APPROVED", "qa_remarks": remarks}}
    )
    
    # Create inventory transaction (FIFO record)
    inv_txn = {
        "id": str(uuid.uuid4()),
        "warehouse_id": grn['warehouse_id'],
        "item_id": grn['item_id'],
        "txn_type": "GRN",
        "txn_ref_id": grn_id,
        "qty": grn['qty'],
        "balance_qty": grn['qty'],  # Initially full quantity available
        "txn_date": grn['received_date'],
        "created_ts": datetime.now(timezone.utc).isoformat()
    }
    await db.inventory_transactions.insert_one(inv_txn)
    
    # AUTO-CREATE MANUAL TRANSACTION for Transaction Management Tab
    # Movement Type 101: GR from PO (Vendor)
    manual_txn = {
        "id": str(uuid.uuid4()),
        "movement_type": "101",  # Goods Receipt from PO
        "item_id": grn['item_id'],
        "warehouse_id": grn['warehouse_id'],
        "qty": grn['qty'],
        "reference": grn.get('grn_number', grn_id),
        "remarks": f"Auto-created from GRN approval. {remarks if remarks else ''}",
        "txn_date": grn['received_date'],
        "vendor_id": grn.get('vendor_id'),
        "created_ts": datetime.now(timezone.utc).isoformat()
    }
    await db.manual_transactions.insert_one(manual_txn)
    
    # Update or create inventory summary
    existing_inv = await db.inventory.find_one({
        "warehouse_id": grn['warehouse_id'],
        "item_id": grn['item_id']
    }, {"_id": 0})
    
    if existing_inv:
        new_qty = existing_inv['qty'] + grn['qty']
        await db.inventory.update_one(
            {"id": existing_inv['id']},
            {"$set": {
                "qty": new_qty,
                "last_txn_ts": datetime.now(timezone.utc).isoformat()
            }}
        )
    else:
        new_inv = {
            "id": str(uuid.uuid4()),
            "warehouse_id": grn['warehouse_id'],
            "item_id": grn['item_id'],
            "qty": grn['qty'],
            "allocated": 0,
            "safety_stock": 0,
            "reorder_point": 0,
            "last_txn_ts": datetime.now(timezone.utc).isoformat()
        }
        await db.inventory.insert_one(new_inv)
    
    return {"message": "GRN approved, inventory updated, and transaction recorded", "qty_added": grn['qty']}

@api_router.post("/grn/{grn_id}/qa-reject")
async def reject_grn_qa(grn_id: str, remarks: str):
    """Reject QA inspection - do not add to inventory"""
    grn = await db.grn.find_one({"id": grn_id}, {"_id": 0})
    if not grn:
        raise HTTPException(status_code=404, detail="GRN not found")
    
    if grn['qa_status'] != 'PENDING':
        raise HTTPException(status_code=400, detail="GRN already processed")
    
    await db.grn.update_one(
        {"id": grn_id},
        {"$set": {"qa_status": "REJECTED", "qa_remarks": remarks}}
    )
    
    return {"message": "GRN rejected", "remarks": remarks}

# ============ DISPATCH/INVOICE APIs ============

@api_router.post("/dispatch/create", response_model=Dispatch)
async def create_dispatch(dispatch: Dispatch):
    """Create dispatch/invoice with FIFO inventory consumption"""
    
    # Get BOM for the item
    bom_items = await db.boms.find({"parent_item_id": dispatch.item_id}, {"_id": 0}).to_list(1000)
    
    bom_consumed = {}
    
    # For each BOM component, consume inventory using FIFO
    for bom_item in bom_items:
        child_item_id = bom_item['child_item_id']
        required_qty = bom_item['qty_per'] * dispatch.qty
        
        # Get FIFO transactions with remaining balance
        fifo_txns = await db.inventory_transactions.find({
            "warehouse_id": dispatch.warehouse_id,
            "item_id": child_item_id,
            "balance_qty": {"$gt": 0}
        }, {"_id": 0}).sort("txn_date", 1).to_list(1000)
        
        remaining_to_consume = required_qty
        
        for txn in fifo_txns:
            if remaining_to_consume <= 0:
                break
            
            consume_from_this = min(txn['balance_qty'], remaining_to_consume)
            
            # Update balance in transaction
            new_balance = txn['balance_qty'] - consume_from_this
            await db.inventory_transactions.update_one(
                {"id": txn['id']},
                {"$set": {"balance_qty": new_balance}}
            )
            
            remaining_to_consume -= consume_from_this
        
        if remaining_to_consume > 0:
            raise HTTPException(
                status_code=400, 
                detail=f"Insufficient inventory for item {child_item_id}. Short by {remaining_to_consume}"
            )
        
        bom_consumed[child_item_id] = required_qty
        
        # Update inventory summary
        inv = await db.inventory.find_one({
            "warehouse_id": dispatch.warehouse_id,
            "item_id": child_item_id
        }, {"_id": 0})
        
        if inv:
            await db.inventory.update_one(
                {"id": inv['id']},
                {"$set": {
                    "qty": inv['qty'] - required_qty,
                    "last_txn_ts": datetime.now(timezone.utc).isoformat()
                }}
            )
    
    # Also consume the finished good itself using FIFO
    fifo_txns = await db.inventory_transactions.find({
        "warehouse_id": dispatch.warehouse_id,
        "item_id": dispatch.item_id,
        "balance_qty": {"$gt": 0}
    }, {"_id": 0}).sort("txn_date", 1).to_list(1000)
    
    remaining_to_consume = dispatch.qty
    
    for txn in fifo_txns:
        if remaining_to_consume <= 0:
            break
        
        consume_from_this = min(txn['balance_qty'], remaining_to_consume)
        
        new_balance = txn['balance_qty'] - consume_from_this
        await db.inventory_transactions.update_one(
            {"id": txn['id']},
            {"$set": {"balance_qty": new_balance}}
        )
        
        remaining_to_consume -= consume_from_this
    
    if remaining_to_consume > 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Insufficient inventory for finished good {dispatch.item_id}. Short by {remaining_to_consume}"
        )
    
    # Update FG inventory
    fg_inv = await db.inventory.find_one({
        "warehouse_id": dispatch.warehouse_id,
        "item_id": dispatch.item_id
    }, {"_id": 0})
    
    if fg_inv:
        await db.inventory.update_one(
            {"id": fg_inv['id']},
            {"$set": {
                "qty": fg_inv['qty'] - dispatch.qty,
                "last_txn_ts": datetime.now(timezone.utc).isoformat()
            }}
        )
    
    # Create dispatch record
    dispatch.bom_consumed = bom_consumed
    doc = dispatch.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.dispatch.insert_one(doc)
    
    # AUTO-CREATE MANUAL TRANSACTION for FG Dispatch
    # Movement Type 601: GI to Customer (Dispatch)
    manual_txn_dispatch = {
        "id": str(uuid.uuid4()),
        "movement_type": "601",  # Goods Issue to Customer
        "item_id": dispatch.item_id,
        "warehouse_id": dispatch.warehouse_id,
        "qty": dispatch.qty,
        "reference": dispatch.invoice_number,
        "remarks": f"Auto-created from dispatch. Invoice: {dispatch.invoice_number}",
        "txn_date": dispatch.dispatch_date,
        "customer_id": dispatch.customer_id,
        "created_ts": datetime.now(timezone.utc).isoformat()
    }
    await db.manual_transactions.insert_one(manual_txn_dispatch)
    
    # AUTO-CREATE MANUAL TRANSACTIONS for BOM Components consumed
    # Movement Type 261: GI to Production Order (component consumption during dispatch)
    for child_item_id, qty_consumed in bom_consumed.items():
        manual_txn_comp = {
            "id": str(uuid.uuid4()),
            "movement_type": "261",  # Goods Issue to Production Order
            "item_id": child_item_id,
            "warehouse_id": dispatch.warehouse_id,
            "qty": qty_consumed,
            "reference": dispatch.invoice_number,
            "remarks": f"Auto-created from dispatch. Component consumed for Invoice: {dispatch.invoice_number}",
            "txn_date": dispatch.dispatch_date,
            "created_ts": datetime.now(timezone.utc).isoformat()
        }
        await db.manual_transactions.insert_one(manual_txn_comp)
    
    return dispatch

@api_router.get("/dispatch", response_model=List[Dispatch])
async def get_dispatches():
    """Get all dispatch records"""
    dispatches = await db.dispatch.find({}, {"_id": 0}).to_list(1000)
    for d in dispatches:
        if isinstance(d.get('created_ts'), str):
            d['created_ts'] = datetime.fromisoformat(d['created_ts'])
    return dispatches

# ============ INVENTORY TRANSACTIONS APIs ============

@api_router.get("/inventory-transactions", response_model=List[InventoryTransaction])
async def get_inventory_transactions(item_id: Optional[str] = None, warehouse_id: Optional[str] = None):
    """Get inventory transactions for audit trail"""
    query = {}
    if item_id:
        query['item_id'] = item_id
    if warehouse_id:
        query['warehouse_id'] = warehouse_id
    
    txns = await db.inventory_transactions.find(query, {"_id": 0}).sort("created_ts", -1).to_list(1000)
    for t in txns:
        if isinstance(t.get('created_ts'), str):
            t['created_ts'] = datetime.fromisoformat(t['created_ts'])
    return txns

# Monthly Schedule Upload
class ScheduleUpload(BaseModel):
    customer_id: str
    item_id: str
    month_year: Optional[str] = None  # Keep for backward compatibility
    start_date: str  # YYYY-MM-DD
    end_date: str  # YYYY-MM-DD
    qty: int

@api_router.post("/schedule/upload")
async def upload_schedule(schedules: List[ScheduleUpload]):
    """Upload schedules with date range and auto-split to daily demand"""
    result = {"uploaded": 0, "daily_created": 0}
    
    for schedule in schedules:
        # Use start_date and end_date for date range
        start_date = schedule.start_date
        end_date = schedule.end_date
        
        # Save schedule with date range
        schedule_doc = {
            "id": str(uuid.uuid4()),
            "customer_id": schedule.customer_id,
            "item_id": schedule.item_id,
            "start_date": start_date,
            "end_date": end_date,
            "qty": schedule.qty,
            "created_ts": datetime.now(timezone.utc).isoformat()
        }
        await db.customer_monthly_schedule.insert_one(schedule_doc)
        result["uploaded"] += 1
        
        # Get customer calendar for the date range
        cal_records = await db.customer_calendar.find({
            "customer_id": schedule.customer_id,
            "date": {"$gte": start_date, "$lte": end_date},
            "is_holiday": False
        }, {"_id": 0}).to_list(1000)
        
        working_days = [rec['date'] for rec in cal_records]
        
        # If no calendar, generate working days (skip weekends)
        if not working_days:
            working_days = []
            current_date = datetime.strptime(start_date, '%Y-%m-%d')
            end_date_obj = datetime.strptime(end_date, '%Y-%m-%d')
            
            while current_date <= end_date_obj:
                # Skip weekends (Saturday=5, Sunday=6)
                if current_date.weekday() < 5:
                    working_days.append(current_date.strftime('%Y-%m-%d'))
                current_date += timedelta(days=1)
        
        if working_days:
            daily_qty = schedule.qty / len(working_days)
            
            # Delete existing daily demand for this customer-item-date range
            await db.daily_demand.delete_many({
                "customer_id": schedule.customer_id,
                "item_id": schedule.item_id,
                "demand_date": {"$gte": start_date, "$lte": end_date}
            })
            
            # Create daily demand records
            for work_date in working_days:
                daily_doc = {
                    "id": str(uuid.uuid4()),
                    "customer_id": schedule.customer_id,
                    "item_id": schedule.item_id,
                    "demand_date": work_date,
                    "qty": round(daily_qty, 2),
                    "created_ts": datetime.now(timezone.utc).isoformat()
                }
                await db.daily_demand.insert_one(daily_doc)
                result["daily_created"] += 1
    
    return result

@api_router.get("/schedule/monthly", response_model=List[CustomerMonthlySchedule])
async def get_monthly_schedules():
    schedules = await db.customer_monthly_schedule.find({}, {"_id": 0}).to_list(1000)
    for s in schedules:
        if isinstance(s.get('created_ts'), str):
            s['created_ts'] = datetime.fromisoformat(s['created_ts'])
    return schedules

@api_router.delete("/schedule/all")
async def delete_all_schedules():
    """Delete all schedules and daily demands (reset) - MUST be before /{schedule_id} route"""
    schedule_result = await db.customer_monthly_schedule.delete_many({})
    demand_result = await db.daily_demand.delete_many({})
    mrp_result = await db.mrp_requirements.delete_many({})
    
    return {
        "message": "All schedules, daily demands, and MRP requirements cleared",
        "schedules_deleted": schedule_result.deleted_count,
        "daily_demands_deleted": demand_result.deleted_count,
        "mrp_requirements_deleted": mrp_result.deleted_count
    }

@api_router.delete("/schedule/{schedule_id}")
async def delete_schedule(schedule_id: str):
    """Delete a schedule and its related daily demand records"""
    schedule = await db.customer_monthly_schedule.find_one({"id": schedule_id}, {"_id": 0})
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")
    
    # Delete the schedule
    await db.customer_monthly_schedule.delete_one({"id": schedule_id})
    
    # Delete related daily demands
    start_date = schedule.get('start_date')
    end_date = schedule.get('end_date')
    
    if start_date and end_date:
        deleted_demands = await db.daily_demand.delete_many({
            "customer_id": schedule['customer_id'],
            "item_id": schedule['item_id'],
            "demand_date": {"$gte": start_date, "$lte": end_date}
        })
        return {
            "message": "Schedule and related daily demands deleted",
            "daily_demands_deleted": deleted_demands.deleted_count
        }
    else:
        # For old format with month_year
        return {"message": "Schedule deleted", "daily_demands_deleted": 0}

@api_router.get("/schedule/daily", response_model=List[DailyDemand])
async def get_daily_demand(start_date: Optional[str] = None, end_date: Optional[str] = None):
    query = {}
    if start_date and end_date:
        query["demand_date"] = {"$gte": start_date, "$lte": end_date}
    
    demands = await db.daily_demand.find(query, {"_id": 0}).to_list(1000)
    for d in demands:
        if isinstance(d.get('created_ts'), str):
            d['created_ts'] = datetime.fromisoformat(d['created_ts'])
    return demands

@api_router.put("/schedule/daily/{demand_id}")
async def update_daily_demand(demand_id: str, update_data: dict = Body(...)):
    result = await db.daily_demand.update_one(
        {"id": demand_id},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Daily demand not found")
    return {"status": "success", "message": "Daily demand updated"}

# MRP & BOM Explosion
@api_router.post("/mrp/run")
async def run_mrp():
    """Run MRP explosion based on daily demand"""
    # Clear previous MRP requirements
    await db.mrp_requirements.delete_many({})
    
    # Get all daily demands
    demands = await db.daily_demand.find({}, {"_id": 0}).to_list(1000)
    
    if not demands:
        raise HTTPException(status_code=400, detail="No daily demand found. Upload schedules first.")
    
    # Get all BOMs
    boms = await db.boms.find({}, {"_id": 0}).to_list(1000)
    bom_dict = defaultdict(list)
    for bom in boms:
        bom_dict[bom['parent_item_id']].append(bom)
    
    # Get all item sourcing info
    all_sourcing = await db.item_sourcing.find({}, {"_id": 0}).to_list(1000)
    sourcing_dict = defaultdict(list)
    for s in all_sourcing:
        sourcing_dict[s['item_id']].append(s)
    
    requirements = []
    
    def explode_bom(item_id, qty, need_date_str, level, parent_id=None):
        # Add requirement for this item
        requirements.append({
            "id": str(uuid.uuid4()),
            "item_id": item_id,
            "need_date": need_date_str,
            "qty": qty,
            "level": level,
            "parent_item_id": parent_id,
            "created_ts": datetime.now(timezone.utc).isoformat()
        })
        
        # Check if item has BOM children
        if item_id in bom_dict:
            for bom in bom_dict[item_id]:
                child_qty = qty * bom['qty_per']
                
                # Calculate child need date with lead time
                sourcing = sourcing_dict.get(bom['child_item_id'], [])
                lead_time = 0
                if sourcing:
                    lead_time = sourcing[0].get('lead_time_days', 0)
                
                need_date_obj = datetime.strptime(need_date_str, '%Y-%m-%d')
                child_need_date = need_date_obj - timedelta(days=lead_time)
                child_need_date_str = child_need_date.strftime('%Y-%m-%d')
                
                explode_bom(bom['child_item_id'], child_qty, child_need_date_str, level + 1, item_id)
    
    # Process each demand
    for demand in demands:
        explode_bom(demand['item_id'], demand['qty'], demand['demand_date'], 0)
    
    # Aggregate requirements by item and date
    agg_dict = defaultdict(lambda: defaultdict(float))
    for req in requirements:
        key = (req['item_id'], req['need_date'], req['level'])
        agg_dict[key]['qty'] += req['qty']
        agg_dict[key]['item_id'] = req['item_id']
        agg_dict[key]['need_date'] = req['need_date']
        agg_dict[key]['level'] = req['level']
        agg_dict[key]['parent_item_id'] = req.get('parent_item_id')
    
    # Insert aggregated requirements
    final_reqs = []
    for key, data in agg_dict.items():
        doc = {
            "id": str(uuid.uuid4()),
            "item_id": data['item_id'],
            "need_date": data['need_date'],
            "qty": round(data['qty'], 2),
            "level": data['level'],
            "parent_item_id": data.get('parent_item_id'),
            "created_ts": datetime.now(timezone.utc).isoformat()
        }
        final_reqs.append(doc)
    
    if final_reqs:
        await db.mrp_requirements.insert_many(final_reqs)
    
    return {"status": "success", "requirements_created": len(final_reqs)}

@api_router.get("/mrp/requirements", response_model=List[MrpRequirement])
async def get_mrp_requirements():
    reqs = await db.mrp_requirements.find({}, {"_id": 0}).to_list(1000)
    for r in reqs:
        if isinstance(r.get('created_ts'), str):
            r['created_ts'] = datetime.fromisoformat(r['created_ts'])
    return reqs

# PO Generation
@api_router.post("/procurement/generate-pos")
async def generate_pos():
    """Generate POs based on MRP requirements and SOB% allocation"""
    # Clear previous POs
    await db.purchase_orders.delete_many({})
    
    # Get MRP requirements
    mrp_reqs = await db.mrp_requirements.find({}, {"_id": 0}).to_list(1000)
    
    if not mrp_reqs:
        raise HTTPException(status_code=400, detail="No MRP requirements. Run MRP first.")
    
    # Get sourcing info
    all_sourcing = await db.item_sourcing.find({}, {"_id": 0}).to_list(1000)
    sourcing_dict = defaultdict(list)
    for s in all_sourcing:
        sourcing_dict[s['item_id']].append(s)
    
    # Get existing PO numbers to ensure uniqueness
    existing_pos = await db.purchase_orders.find({}, {"_id": 0, "po_number": 1}).to_list(1000)
    existing_po_numbers = set(po['po_number'] for po in existing_pos if 'po_number' in po)
    
    # Find highest PO number
    po_counter = 1
    if existing_po_numbers:
        for po_num in existing_po_numbers:
            if po_num.startswith("PO-"):
                try:
                    num = int(po_num.split("-")[1])
                    po_counter = max(po_counter, num + 1)
                except:
                    pass
    
    pos_created = []
    
    for req in mrp_reqs:
        sourcing_list = sourcing_dict.get(req['item_id'], [])
        
        for sourcing in sourcing_list:
            if sourcing['mode'] in ['OUTSOURCE', 'HYBRID']:
                # Calculate qty based on SOB%
                po_qty = req['qty'] * (sourcing['sob_share_percent'] / 100)
                
                # Calculate order date
                need_date_obj = datetime.strptime(req['need_date'], '%Y-%m-%d')
                order_date_obj = need_date_obj - timedelta(days=sourcing['lead_time_days'])
                order_date_str = order_date_obj.strftime('%Y-%m-%d')
                
                # Generate unique PO number
                po_number = f"PO-{po_counter:06d}"
                while po_number in existing_po_numbers:
                    po_counter += 1
                    po_number = f"PO-{po_counter:06d}"
                
                po_doc = {
                    "id": str(uuid.uuid4()),
                    "po_number": po_number,
                    "vendor_id": sourcing['vendor_id'],
                    "item_id": req['item_id'],
                    "order_date": order_date_str,
                    "need_date": req['need_date'],
                    "qty": round(po_qty, 2),
                    "status": "DRAFT",
                    "sob_tag": f"{sourcing['sob_share_percent']}%",
                    "created_ts": datetime.now(timezone.utc).isoformat()
                }
                pos_created.append(po_doc)
                existing_po_numbers.add(po_number)
                po_counter += 1
    
    if pos_created:
        await db.purchase_orders.insert_many(pos_created)
    
    return {"status": "success", "pos_created": len(pos_created)}

@api_router.get("/procurement/pos", response_model=List[PurchaseOrder])
async def get_purchase_orders():
    pos = await db.purchase_orders.find({}, {"_id": 0}).to_list(1000)
    for p in pos:
        if isinstance(p.get('created_ts'), str):
            p['created_ts'] = datetime.fromisoformat(p['created_ts'])
    return pos

@api_router.get("/procurement/pos-without-shipment")
async def get_pos_without_shipment():
    """Get POs that don't have shipments created yet"""
    # Get all POs
    pos = await db.purchase_orders.find({}, {"_id": 0}).to_list(1000)
    
    # Get all shipments
    shipments = await db.vendor_shipments.find({}, {"_id": 0, "po_id": 1}).to_list(1000)
    po_ids_with_shipment = set(s['po_id'] for s in shipments)
    
    # Filter POs without shipments
    available_pos = [po for po in pos if po['id'] not in po_ids_with_shipment]
    
    for p in available_pos:
        if isinstance(p.get('created_ts'), str):
            p['created_ts'] = datetime.fromisoformat(p['created_ts'])
    
    return available_pos

# Production Planning
@api_router.post("/production/plan")
async def create_production_plan():
    """Generate production orders for in-house items"""
    # Clear previous production orders
    await db.production_orders.delete_many({})
    
    # Get MRP requirements
    mrp_reqs = await db.mrp_requirements.find({}, {"_id": 0}).to_list(1000)
    
    if not mrp_reqs:
        raise HTTPException(status_code=400, detail="No MRP requirements. Run MRP first.")
    
    # Get sourcing info
    all_sourcing = await db.item_sourcing.find({}, {"_id": 0}).to_list(1000)
    sourcing_dict = defaultdict(list)
    for s in all_sourcing:
        sourcing_dict[s['item_id']].append(s)
    
    # Get machines and items
    machines = await db.machines.find({}, {"_id": 0}).to_list(1000)
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    items_dict = {item['id']: item for item in items}
    skills = await db.skills.find({}, {"_id": 0}).to_list(1000)
    
    wo_counter = 1
    wos_created = []
    
    for req in mrp_reqs:
        sourcing_list = sourcing_dict.get(req['item_id'], [])
        
        for sourcing in sourcing_list:
            if sourcing['mode'] in ['INHOUSE', 'HYBRID']:
                wo_qty = req['qty'] * (sourcing['sob_share_percent'] / 100)
                
                # Assign machine (simple round-robin)
                machine = machines[wo_counter % len(machines)] if machines else None
                skill = skills[0] if skills else None
                
                wo_doc = {
                    "id": str(uuid.uuid4()),
                    "wo_number": f"WO-{wo_counter:06d}",
                    "item_id": req['item_id'],
                    "prod_date": req['need_date'],
                    "plan_qty": round(wo_qty, 2),
                    "machine_id": machine['id'] if machine else None,
                    "skill_id": skill['id'] if skill else None,
                    "status": "PLANNED",
                    "good_qty": 0,
                    "scrap_qty": 0,
                    "created_ts": datetime.now(timezone.utc).isoformat()
                }
                wos_created.append(wo_doc)
                wo_counter += 1
    
    if wos_created:
        await db.production_orders.insert_many(wos_created)
    
    return {"status": "success", "production_orders_created": len(wos_created)}

@api_router.get("/production/orders", response_model=List[ProductionOrder])
async def get_production_orders():
    wos = await db.production_orders.find({}, {"_id": 0}).to_list(1000)
    for w in wos:
        if isinstance(w.get('created_ts'), str):
            w['created_ts'] = datetime.fromisoformat(w['created_ts'])
    return wos

class ProductionCompletionData(BaseModel):
    good_qty: float
    scrap_qty: float
    warehouse_id: str

@api_router.post("/production/start/{wo_id}")
async def start_production(wo_id: str):
    """Start a production order"""
    wo = await db.production_orders.find_one({"id": wo_id}, {"_id": 0})
    if not wo:
        raise HTTPException(status_code=404, detail="Work Order not found")
    
    if wo['status'] != 'PLANNED':
        raise HTTPException(status_code=400, detail="Work Order cannot be started")
    
    await db.production_orders.update_one(
        {"id": wo_id},
        {"$set": {"status": "RUNNING"}}
    )
    
    return {"message": "Production started", "wo_id": wo_id}

@api_router.post("/production/complete/{wo_id}")
async def complete_production(wo_id: str, completion: ProductionCompletionData):
    """Complete production, add finished goods to inventory, and consume BOM components"""
    wo = await db.production_orders.find_one({"id": wo_id}, {"_id": 0})
    if not wo:
        raise HTTPException(status_code=404, detail="Work Order not found")
    
    if wo['status'] == 'COMPLETED':
        raise HTTPException(status_code=400, detail="Work Order already completed")
    
    # Update work order
    await db.production_orders.update_one(
        {"id": wo_id},
        {"$set": {
            "status": "COMPLETED",
            "good_qty": completion.good_qty,
            "scrap_qty": completion.scrap_qty
        }}
    )
    
    components_consumed = []
    
    # Create inventory transaction for good quantity (ADD FG to inventory)
    if completion.good_qty > 0:
        inv_txn = {
            "id": str(uuid.uuid4()),
            "warehouse_id": completion.warehouse_id,
            "item_id": wo['item_id'],
            "txn_type": "PRODUCTION",
            "txn_ref_id": wo_id,
            "qty": completion.good_qty,
            "balance_qty": completion.good_qty,
            "txn_date": wo['prod_date'],
            "created_ts": datetime.now(timezone.utc).isoformat()
        }
        await db.inventory_transactions.insert_one(inv_txn)
        
        # Update inventory summary for FG
        existing_inv = await db.inventory.find_one({
            "warehouse_id": completion.warehouse_id,
            "item_id": wo['item_id']
        }, {"_id": 0})
        
        if existing_inv:
            new_qty = existing_inv['qty'] + completion.good_qty
            await db.inventory.update_one(
                {"id": existing_inv['id']},
                {"$set": {
                    "qty": new_qty,
                    "last_txn_ts": datetime.now(timezone.utc).isoformat()
                }}
            )
        else:
            new_inv = {
                "id": str(uuid.uuid4()),
                "warehouse_id": completion.warehouse_id,
                "item_id": wo['item_id'],
                "qty": completion.good_qty,
                "allocated": 0,
                "safety_stock": 0,
                "reorder_point": 0,
                "last_txn_ts": datetime.now(timezone.utc).isoformat()
            }
            await db.inventory.insert_one(new_inv)
        
        # CONSUME BOM COMPONENTS from inventory
        # Get BOM for this FG item
        bom_entries = await db.boms.find({"parent_item_id": wo['item_id']}, {"_id": 0}).to_list(100)
        
        # AUTO-CREATE MANUAL TRANSACTION for FG Production Receipt
        # Movement Type 531: GR from Production
        manual_txn_fg = {
            "id": str(uuid.uuid4()),
            "movement_type": "531",  # Goods Receipt from Production
            "item_id": wo['item_id'],
            "warehouse_id": completion.warehouse_id,
            "qty": completion.good_qty,
            "reference": wo.get('wo_number', wo_id),
            "remarks": f"Auto-created from production completion. WO: {wo.get('wo_number')}",
            "txn_date": wo['prod_date'],
            "created_ts": datetime.now(timezone.utc).isoformat()
        }
        await db.manual_transactions.insert_one(manual_txn_fg)
        
        if bom_entries:
            for bom in bom_entries:
                component_qty_needed = completion.good_qty * bom['qty_per']
                
                # Get inventory transactions for this component (FIFO)
                component_txns = await db.inventory_transactions.find({
                    "item_id": bom['child_item_id'],
                    "warehouse_id": completion.warehouse_id,
                    "balance_qty": {"$gt": 0}
                }, {"_id": 0}).sort("created_ts", 1).to_list(100)
                
                remaining_to_consume = component_qty_needed
                
                # Consume from oldest transactions first (FIFO)
                for txn in component_txns:
                    if remaining_to_consume <= 0:
                        break
                    
                    consume_qty = min(txn['balance_qty'], remaining_to_consume)
                    
                    # Update transaction balance
                    await db.inventory_transactions.update_one(
                        {"id": txn['id']},
                        {"$inc": {"balance_qty": -consume_qty}}
                    )
                    
                    remaining_to_consume -= consume_qty
                
                # Update inventory summary for component (DECREASE)
                component_inv = await db.inventory.find_one({
                    "warehouse_id": completion.warehouse_id,
                    "item_id": bom['child_item_id']
                }, {"_id": 0})
                
                if component_inv:
                    new_component_qty = component_inv['qty'] - component_qty_needed
                    await db.inventory.update_one(
                        {"id": component_inv['id']},
                        {"$set": {
                            "qty": max(0, new_component_qty),  # Don't go negative
                            "last_txn_ts": datetime.now(timezone.utc).isoformat()
                        }}
                    )
                    
                    components_consumed.append({
                        "item_id": bom['child_item_id'],
                        "qty_consumed": component_qty_needed,
                        "remaining_inventory": max(0, new_component_qty)
                    })
                    
                    # AUTO-CREATE MANUAL TRANSACTION for Component Consumption
                    # Movement Type 261: GI to Production Order
                    manual_txn_comp = {
                        "id": str(uuid.uuid4()),
                        "movement_type": "261",  # Goods Issue to Production Order
                        "item_id": bom['child_item_id'],
                        "warehouse_id": completion.warehouse_id,
                        "qty": component_qty_needed,
                        "reference": wo.get('wo_number', wo_id),
                        "remarks": f"Auto-created from production. Component consumed for {wo.get('wo_number')}",
                        "txn_date": wo['prod_date'],
                        "created_ts": datetime.now(timezone.utc).isoformat()
                    }
                    await db.manual_transactions.insert_one(manual_txn_comp)
    
    return {
        "message": "Production completed, FG added to inventory, and BOM components consumed",
        "good_qty": completion.good_qty,
        "scrap_qty": completion.scrap_qty,
        "components_consumed": components_consumed
    }

# Dashboard KPIs
@api_router.get("/dashboard/kpis")
async def get_dashboard_kpis():
    # Count records
    total_schedules = await db.customer_monthly_schedule.count_documents({})
    total_daily_demands = await db.daily_demand.count_documents({})
    total_mrp_reqs = await db.mrp_requirements.count_documents({})
    total_pos = await db.purchase_orders.count_documents({})
    total_wos = await db.production_orders.count_documents({})
    
    # Get items by category
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    fg_count = sum(1 for i in items if i.get('category') == 'FG')
    rm_count = sum(1 for i in items if i.get('category') == 'RM')
    sfg_count = sum(1 for i in items if i.get('category') == 'SFG')
    
    return {
        "total_schedules": total_schedules,
        "total_daily_demands": total_daily_demands,
        "total_mrp_requirements": total_mrp_reqs,
        "total_pos": total_pos,
        "total_production_orders": total_wos,
        "fg_items": fg_count,
        "rm_items": rm_count,
        "sfg_items": sfg_count
    }

# Customer Calendar
@api_router.post("/customer-calendar", response_model=CustomerCalendar)
async def create_customer_calendar(cal: CustomerCalendar):
    doc = cal.model_dump()
    await db.customer_calendar.insert_one(doc)
    return cal

@api_router.get("/customer-calendar/{customer_id}", response_model=List[CustomerCalendar])
async def get_customer_calendar(customer_id: str):
    cals = await db.customer_calendar.find({"customer_id": customer_id}, {"_id": 0}).to_list(1000)
    return cals

# ============ TRANSACTION MANAGEMENT ============

# Movement type configurations
MOVEMENT_TYPES = {
    # Receipts (Inventory UP ↑)
    "101": {"name": "GR from PO (Vendor)", "direction": "receipt", "requires": ["vendor_id"]},
    "501": {"name": "GR without PO", "direction": "receipt", "requires": []},
    "531": {"name": "GR from Production", "direction": "receipt", "requires": []},
    "711": {"name": "Return from Customer", "direction": "receipt", "requires": ["customer_id"]},
    
    # Issues (Inventory DOWN ↓)
    "201": {"name": "GI to Cost Center", "direction": "issue", "requires": ["cost_center"]},
    "261": {"name": "GI to Production Order", "direction": "issue", "requires": ["reference"]},
    "601": {"name": "GI to Customer (Dispatch)", "direction": "issue", "requires": ["customer_id"]},
    "551": {"name": "Scrapping", "direction": "issue", "requires": []},
    
    # Transfers
    "311": {"name": "Transfer Posting (From)", "direction": "issue", "requires": ["to_warehouse_id"]},
    "312": {"name": "Transfer Posting (To)", "direction": "receipt", "requires": ["reference"]},
}

@api_router.get("/transactions/movement-types")
async def get_movement_types():
    """Get all SAP movement types"""
    return MOVEMENT_TYPES

@api_router.post("/transactions/manual")
async def create_manual_transaction(txn: ManualTransaction):
    """Create manual inventory transaction with SAP movement type"""
    
    # Validate movement type
    if txn.movement_type not in MOVEMENT_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid movement type: {txn.movement_type}")
    
    movement_config = MOVEMENT_TYPES[txn.movement_type]
    
    # Validate required fields
    for required_field in movement_config.get("requires", []):
        if not getattr(txn, required_field, None):
            raise HTTPException(
                status_code=400, 
                detail=f"Movement type {txn.movement_type} requires {required_field}"
            )
    
    # Check if item exists
    item = await db.items.find_one({"id": txn.item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    # Check if warehouse exists
    warehouse = await db.warehouses.find_one({"id": txn.warehouse_id}, {"_id": 0})
    if not warehouse:
        raise HTTPException(status_code=404, detail="Warehouse not found")
    
    # For transfer movements, check destination warehouse
    if txn.movement_type in ["311", "312"] and txn.to_warehouse_id:
        to_warehouse = await db.warehouses.find_one({"id": txn.to_warehouse_id}, {"_id": 0})
        if not to_warehouse:
            raise HTTPException(status_code=404, detail="Destination warehouse not found")
    
    # Save manual transaction
    doc = txn.model_dump()
    doc['created_ts'] = doc['created_ts'].isoformat()
    await db.manual_transactions.insert_one(doc)
    
    # Update inventory based on movement direction
    direction = movement_config["direction"]
    
    if direction == "receipt" or txn.movement_type == "312":
        # Receipt: Add to inventory
        qty_change = txn.qty
        
        # Create inventory transaction (FIFO tracking)
        inv_txn = {
            "id": str(uuid.uuid4()),
            "warehouse_id": txn.warehouse_id,
            "item_id": txn.item_id,
            "txn_type": f"MANUAL_{txn.movement_type}",
            "txn_ref_id": txn.id,
            "qty": qty_change,
            "balance_qty": qty_change,
            "txn_date": txn.txn_date,
            "created_ts": datetime.now(timezone.utc).isoformat()
        }
        await db.inventory_transactions.insert_one(inv_txn)
        
        # Update inventory summary
        existing_inv = await db.inventory.find_one({
            "warehouse_id": txn.warehouse_id,
            "item_id": txn.item_id
        }, {"_id": 0})
        
        if existing_inv:
            new_qty = existing_inv['qty'] + qty_change
            await db.inventory.update_one(
                {"id": existing_inv['id']},
                {"$set": {
                    "qty": new_qty,
                    "last_txn_ts": datetime.now(timezone.utc).isoformat()
                }}
            )
        else:
            new_inv = {
                "id": str(uuid.uuid4()),
                "warehouse_id": txn.warehouse_id,
                "item_id": txn.item_id,
                "qty": qty_change,
                "allocated": 0,
                "safety_stock": 0,
                "reorder_point": 0,
                "last_txn_ts": datetime.now(timezone.utc).isoformat()
            }
            await db.inventory.insert_one(new_inv)
    
    elif direction == "issue" or txn.movement_type == "311":
        # Issue: Deduct from inventory using FIFO
        qty_to_consume = txn.qty
        
        # Get inventory transactions for FIFO
        inv_txns = await db.inventory_transactions.find({
            "item_id": txn.item_id,
            "warehouse_id": txn.warehouse_id,
            "balance_qty": {"$gt": 0}
        }, {"_id": 0}).sort("created_ts", 1).to_list(100)
        
        remaining_to_consume = qty_to_consume
        
        # Consume from oldest transactions first (FIFO)
        for inv_txn in inv_txns:
            if remaining_to_consume <= 0:
                break
            
            consume_qty = min(inv_txn['balance_qty'], remaining_to_consume)
            
            # Update transaction balance
            await db.inventory_transactions.update_one(
                {"id": inv_txn['id']},
                {"$inc": {"balance_qty": -consume_qty}}
            )
            
            remaining_to_consume -= consume_qty
        
        # Update inventory summary
        existing_inv = await db.inventory.find_one({
            "warehouse_id": txn.warehouse_id,
            "item_id": txn.item_id
        }, {"_id": 0})
        
        if existing_inv:
            new_qty = max(0, existing_inv['qty'] - qty_to_consume)
            await db.inventory.update_one(
                {"id": existing_inv['id']},
                {"$set": {
                    "qty": new_qty,
                    "last_txn_ts": datetime.now(timezone.utc).isoformat()
                }}
            )
    
    return {
        "message": f"Transaction created successfully: {movement_config['name']}",
        "transaction_id": txn.id,
        "movement_type": txn.movement_type,
        "direction": direction
    }

@api_router.get("/transactions/manual")
async def get_manual_transactions(
    item_id: Optional[str] = None,
    warehouse_id: Optional[str] = None,
    movement_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    """Get all manual transactions with filters and calculate running balance"""
    
    # Build filter
    filter_query = {}
    if item_id:
        filter_query["item_id"] = item_id
    if warehouse_id:
        filter_query["warehouse_id"] = warehouse_id
    if movement_type:
        filter_query["movement_type"] = movement_type
    if start_date:
        filter_query["txn_date"] = {"$gte": start_date}
    if end_date:
        if "txn_date" in filter_query:
            filter_query["txn_date"]["$lte"] = end_date
        else:
            filter_query["txn_date"] = {"$lte": end_date}
    
    # Get transactions
    txns = await db.manual_transactions.find(filter_query, {"_id": 0}).sort("txn_date", 1).to_list(1000)
    
    # Parse datetime
    for t in txns:
        if isinstance(t.get('created_ts'), str):
            t['created_ts'] = datetime.fromisoformat(t['created_ts'])
    
    # Calculate running balance for each item-warehouse combination
    balance_tracker = {}  # (item_id, warehouse_id) -> running balance
    
    for txn in txns:
        key = (txn['item_id'], txn['warehouse_id'])
        
        # Initialize if not exists
        if key not in balance_tracker:
            # Get current inventory
            inv = await db.inventory.find_one({
                "item_id": txn['item_id'],
                "warehouse_id": txn['warehouse_id']
            }, {"_id": 0})
            balance_tracker[key] = inv['qty'] if inv else 0
        
        # Update running balance based on movement direction
        movement_config = MOVEMENT_TYPES.get(txn['movement_type'], {})
        direction = movement_config.get('direction', 'receipt')
        
        if direction == "receipt" or txn['movement_type'] == "312":
            balance_tracker[key] += txn['qty']
        elif direction == "issue" or txn['movement_type'] == "311":
            balance_tracker[key] -= txn['qty']
        
        # Add running balance to transaction
        txn['running_balance'] = balance_tracker[key]
        txn['movement_name'] = movement_config.get('name', txn['movement_type'])
        txn['direction'] = direction
    
    return txns

# ============ USER MANAGEMENT APIs ============

@api_router.post("/roles/init-defaults")
async def initialize_default_roles():
    """Initialize default roles if they don't exist"""
    
    default_roles = [
        {
            "id": "role-admin",
            "name": "Admin",
            "description": "Full system access",
            "is_default": True,
            "permissions": {
                "schedule": {"view": True, "create": True, "edit": True, "delete": True},
                "demand": {"view": True, "create": True, "edit": True, "delete": True},
                "mrp": {"view": True, "create": True, "edit": True, "delete": True},
                "procurement": {"view": True, "create": True, "edit": True, "delete": True},
                "shipment": {"view": True, "create": True, "edit": True, "delete": True},
                "grn": {"view": True, "create": True, "edit": True, "delete": True},
                "production": {"view": True, "create": True, "edit": True, "delete": True},
                "dispatch": {"view": True, "create": True, "edit": True, "delete": True},
                "inventory": {"view": True, "create": True, "edit": True, "delete": True},
                "transactions": {"view": True, "create": True, "edit": True, "delete": True},
                "masters": {"view": True, "create": True, "edit": True, "delete": True},
            }
        },
        {
            "id": "role-planner",
            "name": "Planner",
            "description": "Planning and procurement access",
            "is_default": True,
            "permissions": {
                "schedule": {"view": True, "create": True, "edit": True, "delete": True},
                "demand": {"view": True, "create": True, "edit": True, "delete": True},
                "mrp": {"view": True, "create": True, "edit": True, "delete": False},
                "procurement": {"view": True, "create": True, "edit": True, "delete": False},
                "shipment": {"view": True, "create": False, "edit": False, "delete": False},
                "grn": {"view": True, "create": False, "edit": False, "delete": False},
                "production": {"view": True, "create": False, "edit": False, "delete": False},
                "dispatch": {"view": True, "create": False, "edit": False, "delete": False},
                "inventory": {"view": True, "create": False, "edit": False, "delete": False},
                "transactions": {"view": True, "create": False, "edit": False, "delete": False},
                "masters": {"view": True, "create": False, "edit": False, "delete": False},
            }
        },
        {
            "id": "role-production",
            "name": "Production Manager",
            "description": "Production and inventory management",
            "is_default": True,
            "permissions": {
                "schedule": {"view": True, "create": False, "edit": False, "delete": False},
                "demand": {"view": True, "create": False, "edit": False, "delete": False},
                "mrp": {"view": True, "create": False, "edit": False, "delete": False},
                "procurement": {"view": True, "create": False, "edit": False, "delete": False},
                "shipment": {"view": True, "create": False, "edit": False, "delete": False},
                "grn": {"view": True, "create": False, "edit": False, "delete": False},
                "production": {"view": True, "create": True, "edit": True, "delete": False},
                "dispatch": {"view": True, "create": False, "edit": False, "delete": False},
                "inventory": {"view": True, "create": False, "edit": True, "delete": False},
                "transactions": {"view": True, "create": True, "edit": False, "delete": False},
                "masters": {"view": True, "create": False, "edit": False, "delete": False},
            }
        },
        {
            "id": "role-warehouse",
            "name": "Warehouse Manager",
            "description": "Warehouse operations access",
            "is_default": True,
            "permissions": {
                "schedule": {"view": True, "create": False, "edit": False, "delete": False},
                "demand": {"view": True, "create": False, "edit": False, "delete": False},
                "mrp": {"view": True, "create": False, "edit": False, "delete": False},
                "procurement": {"view": True, "create": False, "edit": False, "delete": False},
                "shipment": {"view": True, "create": True, "edit": True, "delete": False},
                "grn": {"view": True, "create": True, "edit": True, "delete": False},
                "production": {"view": True, "create": False, "edit": False, "delete": False},
                "dispatch": {"view": True, "create": True, "edit": True, "delete": False},
                "inventory": {"view": True, "create": False, "edit": False, "delete": False},
                "transactions": {"view": True, "create": True, "edit": False, "delete": False},
                "masters": {"view": True, "create": False, "edit": False, "delete": False},
            }
        },
        {
            "id": "role-viewer",
            "name": "Viewer",
            "description": "Read-only access to all modules",
            "is_default": True,
            "permissions": {
                "schedule": {"view": True, "create": False, "edit": False, "delete": False},
                "demand": {"view": True, "create": False, "edit": False, "delete": False},
                "mrp": {"view": True, "create": False, "edit": False, "delete": False},
                "procurement": {"view": True, "create": False, "edit": False, "delete": False},
                "shipment": {"view": True, "create": False, "edit": False, "delete": False},
                "grn": {"view": True, "create": False, "edit": False, "delete": False},
                "production": {"view": True, "create": False, "edit": False, "delete": False},
                "dispatch": {"view": True, "create": False, "edit": False, "delete": False},
                "inventory": {"view": True, "create": False, "edit": False, "delete": False},
                "transactions": {"view": True, "create": False, "edit": False, "delete": False},
                "masters": {"view": True, "create": False, "edit": False, "delete": False},
            }
        }
    ]
    
    created_count = 0
    for role_data in default_roles:
        existing = await db.roles.find_one({"id": role_data["id"]}, {"_id": 0})
        if not existing:
            await db.roles.insert_one(role_data)
            created_count += 1
    
    return {"message": f"Initialized {created_count} default roles"}

@api_router.get("/roles", response_model=List[Role])
async def get_roles():
    """Get all roles"""
    roles = await db.roles.find({}, {"_id": 0}).to_list(1000)
    return roles

@api_router.post("/roles", response_model=Role)
async def create_role(role: Role):
    """Create a new custom role"""
    # Prevent creating roles with default flag
    role.is_default = False
    
    doc = role.model_dump()
    if 'created_ts' in doc:
        doc['created_ts'] = doc['created_ts'].isoformat()
    await db.roles.insert_one(doc)
    return role

@api_router.put("/roles/{role_id}", response_model=Role)
async def update_role(role_id: str, role: Role):
    """Update a role (cannot update default roles)"""
    existing = await db.roles.find_one({"id": role_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Role not found")
    
    if existing.get('is_default', False):
        raise HTTPException(status_code=400, detail="Cannot modify default roles")
    
    doc = role.model_dump()
    if 'created_ts' in doc:
        doc['created_ts'] = doc['created_ts'].isoformat()
    await db.roles.update_one({"id": role_id}, {"$set": doc})
    return role

@api_router.delete("/roles/{role_id}")
async def delete_role(role_id: str):
    """Delete a custom role (cannot delete default roles)"""
    existing = await db.roles.find_one({"id": role_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Role not found")
    
    if existing.get('is_default', False):
        raise HTTPException(status_code=400, detail="Cannot delete default roles")
    
    # Check if any users have this role
    user_count = await db.users.count_documents({"role_id": role_id})
    if user_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete role. {user_count} user(s) assigned to this role")
    
    await db.roles.delete_one({"id": role_id})
    return {"message": "Role deleted successfully"}

@api_router.get("/users", response_model=List[User])
async def get_users():
    """Get all users"""
    users = await db.users.find({}, {"_id": 0}).to_list(1000)
    # Hide password hash
    for user in users:
        user.pop('password_hash', None)
    return users

@api_router.post("/users", response_model=User)
async def create_user(user: User):
    """Create a new user"""
    # Check if username or email already exists
    existing = await db.users.find_one({
        "$or": [
            {"username": user.username},
            {"email": user.email}
        ]
    }, {"_id": 0})
    
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already exists")
    
    # Check if role exists
    role = await db.roles.find_one({"id": user.role_id}, {"_id": 0})
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    
    doc = user.model_dump()
    if 'created_ts' in doc:
        doc['created_ts'] = doc['created_ts'].isoformat()
    if 'last_login' in doc and doc['last_login']:
        doc['last_login'] = doc['last_login'].isoformat()
    
    await db.users.insert_one(doc)
    
    # Return without password hash
    user.password_hash = None
    return user

@api_router.put("/users/{user_id}", response_model=User)
async def update_user(user_id: str, user: User):
    """Update a user"""
    existing = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Check if role exists
    role = await db.roles.find_one({"id": user.role_id}, {"_id": 0})
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    
    doc = user.model_dump()
    if 'created_ts' in doc:
        doc['created_ts'] = doc['created_ts'].isoformat()
    if 'last_login' in doc and doc['last_login']:
        doc['last_login'] = doc['last_login'].isoformat()
    
    await db.users.update_one({"id": user_id}, {"$set": doc})
    
    # Return without password hash
    user.password_hash = None
    return user

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str):
    """Delete a user"""
    existing = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.delete_one({"id": user_id})
    return {"message": "User deleted successfully"}

@api_router.post("/users/{user_id}/toggle-active")
async def toggle_user_active(user_id: str):
    """Toggle user active status"""
    existing = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="User not found")
    
    new_status = not existing.get('is_active', True)
    await db.users.update_one({"id": user_id}, {"$set": {"is_active": new_status}})
    
    return {"message": f"User {'activated' if new_status else 'deactivated'} successfully", "is_active": new_status}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
