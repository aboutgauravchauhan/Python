import { useState, useEffect } from 'react';
import axios from 'axios';
import { Truck, Package, CheckCircle, Clock, Plus, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const VendorShipmentView = () => {
  const [shipments, setShipments] = useState([]);
  const [items, setItems] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [pos, setPos] = useState([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [statusAction, setStatusAction] = useState('');
  const [statusDate, setStatusDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [newShipment, setNewShipment] = useState({
    shipment_number: '',
    po_id: '',
    vendor_id: '',
    item_id: '',
    qty: 0,
    warehouse_id: '',
    shipment_status: 'READY_FOR_PICKUP',
    ready_date: new Date().toISOString().split('T')[0]
  });
  
  const [selectedPo, setSelectedPo] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [shipmentRes, itemRes, vendorRes, whRes, poRes] = await Promise.all([
        axios.get(`${API}/vendor-shipment`),
        axios.get(`${API}/items`),
        axios.get(`${API}/vendors`),
        axios.get(`${API}/warehouses`),
        axios.get(`${API}/procurement/pos-without-shipment`)  // Only get POs without shipments
      ]);
      setShipments(shipmentRes.data);
      setItems(itemRes.data);
      setVendors(vendorRes.data);
      setWarehouses(whRes.data);
      setPos(poRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    }
  };

  const generateShipmentNumber = async () => {
    try {
      const res = await axios.post(`${API}/vendor-shipment/generate-number`);
      setNewShipment(prev => ({ ...prev, shipment_number: res.data.shipment_number }));
    } catch (error) {
      toast.error('Failed to generate shipment number');
    }
  };

  const handleApplyPo = async () => {
    console.log('Apply button clicked, selectedPo:', selectedPo);
    
    if (!selectedPo) {
      toast.error('Please select a PO first');
      return;
    }
    
    try {
      console.log('Fetching PO details for:', selectedPo);
      const res = await axios.get(`${API}/vendor-shipment/po-items/${selectedPo}`);
      console.log('PO details received:', res.data);
      
      setNewShipment(prev => {
        const updated = {
          ...prev,
          po_id: selectedPo,
          vendor_id: res.data.vendor_id,
          item_id: res.data.item_id,
          qty: res.data.qty
        };
        console.log('Updating shipment state:', updated);
        return updated;
      });
      
      toast.success('PO details loaded successfully');
    } catch (error) {
      console.error('Error loading PO details:', error);
      toast.error('Failed to load PO details: ' + (error.response?.data?.detail || error.message));
    }
  };

  const openCreateDialog = async () => {
    setSelectedPo('');
    setNewShipment({
      shipment_number: '',
      po_id: '',
      vendor_id: '',
      item_id: '',
      qty: 0,
      warehouse_id: '',
      shipment_status: 'READY_FOR_PICKUP',
      ready_date: new Date().toISOString().split('T')[0]
    });
    setShowCreateDialog(true);
    // Generate shipment number after dialog opens
    await generateShipmentNumber();
  };

  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
  };

  const getVendorName = (id) => vendors.find(v => v.id === id)?.name || 'N/A';
  const getWarehouseName = (id) => warehouses.find(w => w.id === id)?.name || 'N/A';
  const getPoNumber = (id) => pos.find(p => p.id === id)?.po_number || 'N/A';

  const handleCreateShipment = async () => {
    console.log('=== CREATE SHIPMENT BUTTON CLICKED ===');
    console.log('Current shipment state:', JSON.stringify(newShipment, null, 2));
    
    // Check each required field individually for better error messages
    if (!newShipment.shipment_number) {
      console.error('Missing shipment_number');
      toast.error('Shipment number is missing. Please close and reopen the dialog.');
      return;
    }
    if (!newShipment.po_id) {
      console.error('Missing po_id');
      toast.error('Please select a PO and click Apply');
      return;
    }
    if (!newShipment.vendor_id) {
      console.error('Missing vendor_id');
      toast.error('Vendor is missing. Please select a PO and click Apply');
      return;
    }
    if (!newShipment.item_id) {
      console.error('Missing item_id');
      toast.error('Item is missing. Please select a PO and click Apply');
      return;
    }
    if (!newShipment.warehouse_id) {
      console.error('Missing warehouse_id');
      toast.error('Please select a warehouse');
      return;
    }
    
    // Convert qty to number if it's a string
    const qty = typeof newShipment.qty === 'string' ? parseFloat(newShipment.qty) : newShipment.qty;
    
    if (!qty || qty <= 0 || isNaN(qty)) {
      console.error('Invalid qty:', newShipment.qty, 'parsed:', qty);
      toast.error('Quantity must be greater than 0. Please select a PO and click Apply');
      return;
    }

    try {
      const shipmentData = {
        ...newShipment,
        qty: qty  // Ensure qty is a number
      };
      console.log('Sending shipment data to API:', JSON.stringify(shipmentData, null, 2));
      
      const response = await axios.post(`${API}/vendor-shipment/create`, shipmentData);
      console.log('API response:', response.data);
      
      toast.success('Vendor shipment created successfully');
      setShowCreateDialog(false);
      setNewShipment({
        shipment_number: '',
        po_id: '',
        vendor_id: '',
        item_id: '',
        qty: 0,
        warehouse_id: '',
        shipment_status: 'READY_FOR_PICKUP',
        ready_date: new Date().toISOString().split('T')[0]
      });
      fetchData();
    } catch (error) {
      console.error('Error creating shipment:', error);
      console.error('Error response:', error.response?.data);
      toast.error(error.response?.data?.detail || 'Failed to create shipment');
    }
  };

  const openStatusDialog = (shipment, action) => {
    setSelectedShipment(shipment);
    setStatusAction(action);
    setStatusDate(new Date().toISOString().split('T')[0]);
    setShowStatusDialog(true);
  };

  const handleStatusUpdate = async () => {
    if (!selectedShipment) return;

    try {
      let endpoint = '';
      let params = {};
      
      if (statusAction === 'ready') {
        endpoint = `${API}/vendor-shipment/${selectedShipment.id}/mark-ready`;
        params = { ready_date: statusDate };
      } else if (statusAction === 'in_transit') {
        endpoint = `${API}/vendor-shipment/${selectedShipment.id}/mark-in-transit`;
        params = { pickup_date: statusDate };
      } else if (statusAction === 'received') {
        endpoint = `${API}/vendor-shipment/${selectedShipment.id}/mark-received`;
        params = { received_date: statusDate, create_grn: true };
      }
      
      const response = await axios.post(endpoint, null, { params });
      toast.success(response.data.message);
      
      if (response.data.grn_created) {
        toast.info(`GRN created automatically: ${response.data.grn_id}`, { duration: 5000 });
      }
      
      setShowStatusDialog(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || `Failed to update shipment status`);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'READY_FOR_PICKUP':
        return <Badge className="bg-blue-100 text-blue-800">Ready for Pickup</Badge>;
      case 'IN_TRANSIT':
        return <Badge className="bg-orange-100 text-orange-800">In Transit</Badge>;
      case 'RECEIVED':
        return <Badge className="bg-green-100 text-green-800">Received</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getNextAction = (shipment) => {
    if (shipment.shipment_status === 'READY_FOR_PICKUP') {
      return (
        <Button
          size="sm"
          className="bg-orange-600 hover:bg-orange-700"
          onClick={() => openStatusDialog(shipment, 'in_transit')}
        >
          <Truck className="h-4 w-4 mr-1" />
          Mark In Transit
        </Button>
      );
    } else if (shipment.shipment_status === 'IN_TRANSIT') {
      return (
        <Button
          size="sm"
          className="bg-green-600 hover:bg-green-700"
          onClick={() => openStatusDialog(shipment, 'received')}
        >
          <CheckCircle className="h-4 w-4 mr-1" />
          Mark Received & Create GRN
        </Button>
      );
    } else {
      return <span className="text-sm text-gray-500">Complete</span>;
    }
  };

  // Group shipments by status
  const readyShipments = shipments.filter(s => s.shipment_status === 'READY_FOR_PICKUP');
  const transitShipments = shipments.filter(s => s.shipment_status === 'IN_TRANSIT');
  const receivedShipments = shipments.filter(s => s.shipment_status === 'RECEIVED');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Vendor Shipment Tracking</h2>
          <p className="text-gray-500">Track inbound shipments from vendors for milk run planning</p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Create Shipment
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Ready for Pickup</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{readyShipments.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">In Transit</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{transitShipments.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Received</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{receivedShipments.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Shipments by Status */}
      {[
        { title: 'Ready for Pickup', icon: Clock, data: readyShipments, color: 'blue' },
        { title: 'In Transit', icon: Truck, data: transitShipments, color: 'orange' },
        { title: 'Received', icon: CheckCircle, data: receivedShipments, color: 'green' }
      ].map(({ title, icon: Icon, data, color }) => data.length > 0 && (
        <Card key={title}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Icon className={`h-5 w-5 text-${color}-600`} />
              {title} ({data.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative w-full overflow-auto">
              <table className="w-full caption-bottom text-sm">
                <thead className="[&_tr]:border-b">
                  <tr className="border-b transition-colors hover:bg-muted/50">
                    <th className="h-10 px-2 text-left align-middle font-medium">Shipment #</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">PO Number</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Vendor</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Item</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Quantity</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Warehouse</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Status</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Dates</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child]:border-0">
                  {data.map((shipment) => (
                    <tr key={shipment.id} className="border-b transition-colors hover:bg-muted/50">
                      <td className="p-2 align-middle font-medium">{shipment.shipment_number}</td>
                      <td className="p-2 align-middle">{getPoNumber(shipment.po_id)}</td>
                      <td className="p-2 align-middle">{getVendorName(shipment.vendor_id)}</td>
                      <td className="p-2 align-middle">{getItemInfo(shipment.item_id)}</td>
                      <td className="p-2 align-middle">{shipment.qty}</td>
                      <td className="p-2 align-middle">{getWarehouseName(shipment.warehouse_id)}</td>
                      <td className="p-2 align-middle">{getStatusBadge(shipment.shipment_status)}</td>
                      <td className="p-2 align-middle text-sm">
                        {shipment.ready_date && <div>Ready: {shipment.ready_date}</div>}
                        {shipment.pickup_date && <div>Pickup: {shipment.pickup_date}</div>}
                        {shipment.received_date && <div>Received: {shipment.received_date}</div>}
                      </td>
                      <td className="p-2 align-middle">{getNextAction(shipment)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Create Shipment Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Vendor Shipment</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); handleCreateShipment(); }}>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div>
              <Label htmlFor="shipment_number">Shipment Number * (Auto-Generated)</Label>
              <Input
                id="shipment_number"
                value={newShipment.shipment_number}
                readOnly
                className="bg-slate-100"
                placeholder="SHP-YYYYMMDD-XXX"
              />
            </div>
            <div>
              <Label htmlFor="ready_date">Ready Date *</Label>
              <Input
                id="ready_date"
                type="date"
                value={newShipment.ready_date}
                onChange={(e) => setNewShipment({ ...newShipment, ready_date: e.target.value })}
              />
            </div>
            <div className="col-span-2">
              <Label htmlFor="po">Purchase Order * (Step 1: Select PO)</Label>
              <div className="flex gap-2">
                <select
                  className="flex-1 border border-slate-300 rounded-md p-2"
                  value={selectedPo}
                  onChange={(e) => setSelectedPo(e.target.value)}
                >
                  <option value="">Select PO first</option>
                  {pos.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.po_number} - {getItemInfo(p.item_id)}
                    </option>
                  ))}
                </select>
                <Button 
                  type="button"
                  onClick={handleApplyPo}
                  disabled={!selectedPo}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Apply
                </Button>
              </div>
              <p className="text-xs text-slate-500 mt-1">Select a PO and click Apply to auto-fill details</p>
            </div>
            <div>
              <Label htmlFor="vendor">Vendor * (Auto-filled from PO)</Label>
              <select
                className="w-full border border-slate-300 rounded-md p-2 bg-slate-100"
                value={newShipment.vendor_id}
                onChange={(e) => setNewShipment({ ...newShipment, vendor_id: e.target.value })}
                disabled
              >
                <option value="">Select PO and apply first</option>
                {vendors.map(v => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="item">Item * (Auto-filled from PO)</Label>
              <select
                className="w-full border border-slate-300 rounded-md p-2 bg-slate-100"
                value={newShipment.item_id}
                onChange={(e) => setNewShipment({ ...newShipment, item_id: e.target.value })}
                disabled
              >
                <option value="">Select PO and apply first</option>
                {items.map(i => (
                  <option key={i.id} value={i.id}>
                    {i.part_number} - {i.description}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="qty">Quantity * (Editable - Can be less than PO qty)</Label>
              <Input
                id="qty"
                type="number"
                step="0.1"
                min="0"
                value={newShipment.qty}
                onChange={(e) => setNewShipment({ ...newShipment, qty: parseFloat(e.target.value) || 0 })}
                className="bg-white"
                placeholder="Enter quantity to ship"
              />
              <p className="text-xs text-slate-500 mt-1">
                You can ship less than PO quantity. Remaining will be reallocated to other vendors.
              </p>
            </div>
            <div>
              <Label htmlFor="warehouse">Warehouse *</Label>
              <select
                className="w-full border border-slate-300 rounded-md p-2"
                value={newShipment.warehouse_id}
                onChange={(e) => setNewShipment({ ...newShipment, warehouse_id: e.target.value })}
              >
                <option value="">Select warehouse</option>
                {warehouses.map(w => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t">
            <button
              type="button"
              className="px-4 py-2 border border-slate-300 rounded-md hover:bg-slate-100"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowCreateDialog(false);
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-semibold"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('BUTTON PHYSICALLY CLICKED!');
                handleCreateShipment();
              }}
            >
              Create Shipment
            </button>
          </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Status Update Dialog */}
      <Dialog open={showStatusDialog} onOpenChange={setShowStatusDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {statusAction === 'ready' && 'Mark as Ready for Pickup'}
              {statusAction === 'in_transit' && 'Mark as In Transit'}
              {statusAction === 'received' && 'Mark as Received & Create GRN'}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="status_date">
              {statusAction === 'ready' && 'Ready Date'}
              {statusAction === 'in_transit' && 'Pickup Date'}
              {statusAction === 'received' && 'Received Date'}
            </Label>
            <Input
              id="status_date"
              type="date"
              value={statusDate}
              onChange={(e) => setStatusDate(e.target.value)}
            />
            {statusAction === 'received' && (
              <p className="text-sm text-gray-600 mt-2">
                A GRN will be automatically created with PENDING QA status
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStatusDialog(false)}>Cancel</Button>
            <Button onClick={handleStatusUpdate}>
              Update Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VendorShipmentView;
