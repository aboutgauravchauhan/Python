import requests
import json

def test_dispatch_bom():
    base_url = "https://smart-inventory-118.preview.emergentagent.com/api"
    
    # Get customers, items, warehouses
    customers = requests.get(f"{base_url}/customers").json()
    items = requests.get(f"{base_url}/items").json()
    warehouses = requests.get(f"{base_url}/warehouses").json()
    boms = requests.get(f"{base_url}/boms").json()
    
    print(f"Found {len(customers)} customers")
    print(f"Found {len(items)} items")
    print(f"Found {len(warehouses)} warehouses")
    print(f"Found {len(boms)} BOMs")
    
    # Get FG item
    fg_items = [i for i in items if i.get('category') == 'FG']
    if not fg_items:
        print("No FG items found")
        return
    
    fg_item = fg_items[0]
    print(f"Testing with FG item: {fg_item['part_number']} - {fg_item['description']}")
    
    # Check BOM for this FG item
    fg_boms = [b for b in boms if b.get('parent_item_id') == fg_item['id']]
    print(f"Found {len(fg_boms)} BOM entries for FG item:")
    for bom in fg_boms:
        child_item = next((i for i in items if i['id'] == bom['child_item_id']), None)
        if child_item:
            print(f"  - {child_item['part_number']}: {bom['qty_per']} per unit")
    
    # Get inventory before dispatch
    inventory = requests.get(f"{base_url}/inventory").json()
    print(f"\nInventory before dispatch:")
    for inv in inventory:
        item = next((i for i in items if i['id'] == inv['item_id']), None)
        if item:
            print(f"  {item['part_number']}: {inv['qty']} units")
    
    # Create dispatch
    customer = customers[0]
    warehouse = warehouses[0]
    
    dispatch_data = {
        "invoice_number": f"INV-BOM-TEST-001",
        "customer_id": customer['id'],
        "item_id": fg_item['id'],
        "dispatch_date": "2025-10-23",
        "qty": 2.0,
        "warehouse_id": warehouse['id'],
        "status": "DISPATCHED"
    }
    
    print(f"\nCreating dispatch for {dispatch_data['qty']} units of {fg_item['part_number']}")
    
    response = requests.post(f"{base_url}/dispatch/create", json=dispatch_data)
    print(f"Dispatch response status: {response.status_code}")
    
    if response.status_code == 200:
        dispatch_result = response.json()
        print(f"Dispatch created: {dispatch_result.get('invoice_number')}")
        bom_consumed = dispatch_result.get('bom_consumed', {})
        print(f"BOM consumed: {bom_consumed}")
        
        if bom_consumed:
            print("BOM consumption details:")
            for item_id, qty_consumed in bom_consumed.items():
                item = next((i for i in items if i['id'] == item_id), None)
                if item:
                    print(f"  {item['part_number']}: {qty_consumed} units consumed")
        else:
            print("❌ No BOM consumption recorded")
    else:
        print(f"❌ Dispatch failed: {response.text}")
    
    # Check inventory after dispatch
    inventory_after = requests.get(f"{base_url}/inventory").json()
    print(f"\nInventory after dispatch:")
    for inv in inventory_after:
        item = next((i for i in items if i['id'] == inv['item_id']), None)
        if item:
            print(f"  {item['part_number']}: {inv['qty']} units")

if __name__ == "__main__":
    test_dispatch_bom()