import { useState, useEffect } from 'react';
import axios from 'axios';
import { Truck, Plus, PackageCheck, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DispatchView = () => {
  const [dispatches, setDispatches] = useState([]);
  const [items, setItems] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [creating, setCreating] = useState(false);
  
  const [newDispatch, setNewDispatch] = useState({
    invoice_number: '',
    customer_id: '',
    item_id: '',
    dispatch_date: new Date().toISOString().split('T')[0],
    qty: 0,
    warehouse_id: '',
    status: 'DISPATCHED'
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [dispatchRes, itemRes, customerRes, whRes, invRes] = await Promise.all([
        axios.get(`${API}/dispatch`),
        axios.get(`${API}/items`),
        axios.get(`${API}/customers`),
        axios.get(`${API}/warehouses`),
        axios.get(`${API}/inventory`)
      ]);
      setDispatches(dispatchRes.data);
      setItems(itemRes.data);
      setCustomers(customerRes.data);
      setWarehouses(whRes.data);
      setInventory(invRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    }
  };

  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
  };

  const getCustomerName = (id) => customers.find(c => c.id === id)?.name || 'N/A';
  const getWarehouseName = (id) => warehouses.find(w => w.id === id)?.name || 'N/A';

  const getAvailableQty = (itemId, warehouseId) => {
    const inv = inventory.find(i => i.item_id === itemId && i.warehouse_id === warehouseId);
    return inv ? inv.qty : 0;
  };

  const handleCreateDispatch = async () => {
    if (!newDispatch.invoice_number || !newDispatch.customer_id || !newDispatch.item_id || 
        !newDispatch.warehouse_id || newDispatch.qty <= 0) {
      toast.error('Please fill all required fields');
      return;
    }

    // Check available quantity
    const availableQty = getAvailableQty(newDispatch.item_id, newDispatch.warehouse_id);
    if (availableQty < newDispatch.qty) {
      toast.error(`Insufficient inventory! Available: ${availableQty}, Requested: ${newDispatch.qty}`);
      return;
    }

    setCreating(true);
    try {
      const response = await axios.post(`${API}/dispatch/create`, newDispatch);
      toast.success('Dispatch created successfully with FIFO inventory consumption');
      
      // Show BOM consumption details if available
      if (response.data.bom_consumed && Object.keys(response.data.bom_consumed).length > 0) {
        const bomDetails = Object.entries(response.data.bom_consumed)
          .map(([itemId, qty]) => `${getItemInfo(itemId)}: ${qty}`)
          .join(', ');
        toast.info(`BOM consumed: ${bomDetails}`, { duration: 5000 });
      }
      
      setShowCreateDialog(false);
      setNewDispatch({
        invoice_number: '',
        customer_id: '',
        item_id: '',
        dispatch_date: new Date().toISOString().split('T')[0],
        qty: 0,
        warehouse_id: '',
        status: 'DISPATCHED'
      });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create dispatch');
    } finally {
      setCreating(false);
    }
  };

  const openCreateDialog = () => {
    // Generate invoice number
    const invoiceNum = `INV-${Date.now().toString().slice(-6)}`;
    setNewDispatch({ ...newDispatch, invoice_number: invoiceNum });
    setShowCreateDialog(true);
  };

  // Group dispatches by date
  const groupedDispatches = dispatches.reduce((acc, dispatch) => {
    const date = dispatch.dispatch_date;
    if (!acc[date]) acc[date] = [];
    acc[date].push(dispatch);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Dispatch & Invoice</h2>
          <p className="text-gray-500">Create dispatch orders with FIFO inventory consumption</p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Create Dispatch
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Total Dispatches</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dispatches.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Total Quantity Dispatched</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dispatches.reduce((sum, d) => sum + d.qty, 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Unique Customers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Set(dispatches.map(d => d.customer_id)).size}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dispatch Records by Date */}
      {Object.keys(groupedDispatches).length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <Truck className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-500">No dispatches created yet</p>
          </CardContent>
        </Card>
      ) : (
        Object.entries(groupedDispatches)
          .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
          .map(([date, dateDispatches]) => (
            <Card key={date}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Truck className="h-5 w-5" />
                  Dispatches on {date}
                </CardTitle>
                <CardDescription>
                  {dateDispatches.length} dispatch{dateDispatches.length !== 1 ? 'es' : ''} | 
                  Total Qty: {dateDispatches.reduce((sum, d) => sum + d.qty, 0)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice Number</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Warehouse</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>BOM Consumed</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dateDispatches.map((dispatch) => (
                      <TableRow key={dispatch.id}>
                        <TableCell className="font-medium">{dispatch.invoice_number}</TableCell>
                        <TableCell>{getCustomerName(dispatch.customer_id)}</TableCell>
                        <TableCell>{getItemInfo(dispatch.item_id)}</TableCell>
                        <TableCell>{dispatch.qty}</TableCell>
                        <TableCell>{getWarehouseName(dispatch.warehouse_id)}</TableCell>
                        <TableCell>
                          <Badge className="bg-green-100 text-green-800">
                            {dispatch.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {dispatch.bom_consumed && Object.keys(dispatch.bom_consumed).length > 0 ? (
                            <div className="text-sm">
                              {Object.entries(dispatch.bom_consumed).map(([itemId, qty]) => (
                                <div key={itemId} className="text-gray-600">
                                  {getItemInfo(itemId)}: {qty}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))
      )}

      {/* Create Dispatch Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Dispatch</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div>
              <Label htmlFor="invoice_number">Invoice Number *</Label>
              <Input
                id="invoice_number"
                value={newDispatch.invoice_number}
                onChange={(e) => setNewDispatch({ ...newDispatch, invoice_number: e.target.value })}
                placeholder="INV-001"
              />
            </div>
            <div>
              <Label htmlFor="dispatch_date">Dispatch Date *</Label>
              <Input
                id="dispatch_date"
                type="date"
                value={newDispatch.dispatch_date}
                onChange={(e) => setNewDispatch({ ...newDispatch, dispatch_date: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="customer">Customer *</Label>
              <Select 
                value={newDispatch.customer_id} 
                onValueChange={(val) => setNewDispatch({ ...newDispatch, customer_id: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select customer" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="warehouse">Warehouse *</Label>
              <Select 
                value={newDispatch.warehouse_id} 
                onValueChange={(val) => setNewDispatch({ ...newDispatch, warehouse_id: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map(w => (
                    <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label htmlFor="item">Item *</Label>
              <Select 
                value={newDispatch.item_id} 
                onValueChange={(val) => setNewDispatch({ ...newDispatch, item_id: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select item" />
                </SelectTrigger>
                <SelectContent>
                  {items.filter(i => i.category === 'FG').map(i => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.part_number} - {i.description}
                      {newDispatch.warehouse_id && (
                        <span className="ml-2 text-xs text-gray-500">
                          (Available: {getAvailableQty(i.id, newDispatch.warehouse_id)})
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="qty">Quantity *</Label>
              <Input
                id="qty"
                type="number"
                value={newDispatch.qty}
                onChange={(e) => setNewDispatch({ ...newDispatch, qty: parseFloat(e.target.value) || 0 })}
                placeholder="0"
              />
              {newDispatch.item_id && newDispatch.warehouse_id && (
                <p className="text-sm text-gray-500 mt-1">
                  Available: {getAvailableQty(newDispatch.item_id, newDispatch.warehouse_id)}
                </p>
              )}
            </div>
          </div>
          {newDispatch.item_id && newDispatch.warehouse_id && 
           getAvailableQty(newDispatch.item_id, newDispatch.warehouse_id) < newDispatch.qty && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
              <div className="text-sm text-yellow-800">
                <p className="font-medium">Insufficient Inventory</p>
                <p>
                  Available: {getAvailableQty(newDispatch.item_id, newDispatch.warehouse_id)} | 
                  Requested: {newDispatch.qty}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreateDispatch} disabled={creating}>
              {creating ? 'Creating...' : 'Create Dispatch'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DispatchView;
