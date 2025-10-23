import { useState, useEffect } from 'react';
import axios from 'axios';
import { PackageCheck, CheckCircle, X, Plus, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const GrnView = () => {
  const [grns, setGrns] = useState([]);
  const [items, setItems] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [pos, setPos] = useState([]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showQADialog, setShowQADialog] = useState(false);
  const [selectedGrn, setSelectedGrn] = useState(null);
  const [qaAction, setQaAction] = useState(''); // 'approve' or 'reject'
  const [qaRemarks, setQaRemarks] = useState('');
  
  const [newGrn, setNewGrn] = useState({
    grn_number: '',
    vendor_id: '',
    item_id: '',
    po_id: '',
    qty: 0,
    warehouse_id: '',
    received_date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [grnRes, itemRes, vendorRes, whRes, poRes] = await Promise.all([
        axios.get(`${API}/grn`),
        axios.get(`${API}/items`),
        axios.get(`${API}/vendors`),
        axios.get(`${API}/warehouses`),
        axios.get(`${API}/procurement/pos`)
      ]);
      setGrns(grnRes.data);
      setItems(itemRes.data);
      setVendors(vendorRes.data);
      setWarehouses(whRes.data);
      setPos(poRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    }
  };

  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
  };

  const getVendorName = (id) => vendors.find(v => v.id === id)?.name || 'N/A';
  const getWarehouseName = (id) => warehouses.find(w => w.id === id)?.name || 'N/A';
  const getPoNumber = (id) => pos.find(p => p.id === id)?.po_number || 'N/A';

  const handleCreateGrn = async () => {
    if (!newGrn.grn_number || !newGrn.vendor_id || !newGrn.item_id || 
        !newGrn.warehouse_id || newGrn.qty <= 0) {
      toast.error('Please fill all required fields');
      return;
    }

    try {
      const grnData = {
        ...newGrn,
        qa_status: 'PENDING',
        po_id: newGrn.po_id || null
      };
      
      await axios.post(`${API}/grn/create`, grnData);
      toast.success('GRN created successfully');
      setShowCreateDialog(false);
      setNewGrn({
        grn_number: '',
        vendor_id: '',
        item_id: '',
        po_id: '',
        qty: 0,
        warehouse_id: '',
        received_date: new Date().toISOString().split('T')[0]
      });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create GRN');
    }
  };

  const openQADialog = (grn, action) => {
    setSelectedGrn(grn);
    setQaAction(action);
    setQaRemarks('');
    setShowQADialog(true);
  };

  const handleQAAction = async () => {
    if (!selectedGrn) return;

    if (qaAction === 'reject' && !qaRemarks.trim()) {
      toast.error('Remarks are required for rejection');
      return;
    }

    try {
      const endpoint = qaAction === 'approve' 
        ? `${API}/grn/${selectedGrn.id}/qa-approve`
        : `${API}/grn/${selectedGrn.id}/qa-reject`;
      
      const response = await axios.post(endpoint, null, {
        params: qaAction === 'approve' && qaRemarks ? { remarks: qaRemarks } : { remarks: qaRemarks }
      });
      
      toast.success(response.data.message);
      setShowQADialog(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || `Failed to ${qaAction} GRN`);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending QA</Badge>;
      case 'APPROVED':
        return <Badge className="bg-green-100 text-green-800">Approved</Badge>;
      case 'REJECTED':
        return <Badge className="bg-red-100 text-red-800">Rejected</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const pendingGrns = grns.filter(g => g.qa_status === 'PENDING');
  const processedGrns = grns.filter(g => g.qa_status !== 'PENDING');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Goods Receipt Note (GRN)</h2>
          <p className="text-gray-500">Manage incoming goods and QA inspection</p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create GRN
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Pending QA</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingGrns.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {grns.filter(g => g.qa_status === 'APPROVED').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">Rejected</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {grns.filter(g => g.qa_status === 'REJECTED').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending QA GRNs */}
      {pendingGrns.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-yellow-600" />
              Pending QA Inspection
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative w-full overflow-auto">
              <table className="w-full caption-bottom text-sm">
                <thead className="[&_tr]:border-b">
                  <tr className="border-b transition-colors hover:bg-muted/50">
                    <th className="h-10 px-2 text-left align-middle font-medium">GRN Number</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Date</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Vendor</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Item</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Quantity</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Warehouse</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">PO Number</th>
                    <th className="h-10 px-2 text-left align-middle font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="[&_tr:last-child]:border-0">
                  {pendingGrns.map((grn) => (
                    <tr key={grn.id} className="border-b transition-colors hover:bg-muted/50">
                      <td className="p-2 align-middle font-medium">{grn.grn_number}</td>
                      <td className="p-2 align-middle">{grn.received_date}</td>
                      <td className="p-2 align-middle">{getVendorName(grn.vendor_id)}</td>
                      <td className="p-2 align-middle">{getItemInfo(grn.item_id)}</td>
                      <td className="p-2 align-middle">{grn.qty}</td>
                      <td className="p-2 align-middle">{getWarehouseName(grn.warehouse_id)}</td>
                      <td className="p-2 align-middle">{grn.po_id ? getPoNumber(grn.po_id) : '-'}</td>
                      <td className="p-2 align-middle">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-green-600 hover:bg-green-50"
                            onClick={() => openQADialog(grn, 'approve')}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => openQADialog(grn, 'reject')}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* All GRN Records */}
      <Card>
        <CardHeader>
          <CardTitle>All GRN Records</CardTitle>
          <CardDescription>Complete history of goods receipts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="relative w-full overflow-auto">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b">
                <tr className="border-b transition-colors hover:bg-muted/50">
                  <th className="h-10 px-2 text-left align-middle font-medium">GRN Number</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Date</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Vendor</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Item</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Quantity</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Warehouse</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Status</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Remarks</th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child]:border-0">
                {grns.map((grn) => (
                  <tr key={grn.id} className="border-b transition-colors hover:bg-muted/50">
                    <td className="p-2 align-middle font-medium">{grn.grn_number}</td>
                    <td className="p-2 align-middle">{grn.received_date}</td>
                    <td className="p-2 align-middle">{getVendorName(grn.vendor_id)}</td>
                    <td className="p-2 align-middle">{getItemInfo(grn.item_id)}</td>
                    <td className="p-2 align-middle">{grn.qty}</td>
                    <td className="p-2 align-middle">{getWarehouseName(grn.warehouse_id)}</td>
                    <td className="p-2 align-middle">{getStatusBadge(grn.qa_status)}</td>
                    <td className="p-2 align-middle text-sm text-gray-600">{grn.qa_remarks || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Create GRN Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New GRN</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div>
              <Label htmlFor="grn_number">GRN Number *</Label>
              <Input
                id="grn_number"
                value={newGrn.grn_number}
                onChange={(e) => setNewGrn({ ...newGrn, grn_number: e.target.value })}
                placeholder="GRN-001"
              />
            </div>
            <div>
              <Label htmlFor="received_date">Received Date *</Label>
              <Input
                id="received_date"
                type="date"
                value={newGrn.received_date}
                onChange={(e) => setNewGrn({ ...newGrn, received_date: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="vendor">Vendor *</Label>
              <Select value={newGrn.vendor_id} onValueChange={(val) => setNewGrn({ ...newGrn, vendor_id: val })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select vendor" />
                </SelectTrigger>
                <SelectContent>
                  {vendors.map(v => (
                    <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="item">Item *</Label>
              <Select value={newGrn.item_id} onValueChange={(val) => setNewGrn({ ...newGrn, item_id: val })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select item" />
                </SelectTrigger>
                <SelectContent>
                  {items.map(i => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.part_number} - {i.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="warehouse">Warehouse *</Label>
              <Select value={newGrn.warehouse_id} onValueChange={(val) => setNewGrn({ ...newGrn, warehouse_id: val })}>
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
            <div>
              <Label htmlFor="qty">Quantity *</Label>
              <Input
                id="qty"
                type="number"
                value={newGrn.qty}
                onChange={(e) => setNewGrn({ ...newGrn, qty: parseFloat(e.target.value) || 0 })}
                placeholder="0"
              />
            </div>
            <div className="col-span-2">
              <Label htmlFor="po_id">PO Number (Optional)</Label>
              <Select value={newGrn.po_id} onValueChange={(val) => setNewGrn({ ...newGrn, po_id: val })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select PO (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {pos.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.po_number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreateGrn}>Create GRN</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* QA Action Dialog */}
      <Dialog open={showQADialog} onOpenChange={setShowQADialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {qaAction === 'approve' ? 'Approve' : 'Reject'} QA Inspection
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="qa_remarks">
              Remarks {qaAction === 'reject' && '*'}
            </Label>
            <Textarea
              id="qa_remarks"
              value={qaRemarks}
              onChange={(e) => setQaRemarks(e.target.value)}
              placeholder="Enter QA inspection remarks..."
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowQADialog(false)}>Cancel</Button>
            <Button
              className={qaAction === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}
              onClick={handleQAAction}
            >
              {qaAction === 'approve' ? 'Approve & Add to Inventory' : 'Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default GrnView;
