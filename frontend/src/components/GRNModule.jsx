import { useState, useEffect } from 'react';
import axios from 'axios';
import { FileCheck, Truck, Package, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const GRNModule = () => {
  const [pos, setPos] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [items, setItems] = useState([]);
  const [creatingGRN, setCreatingGRN] = useState(null);
  const [grnData, setGrnData] = useState({
    received_qty: 0,
    rejected_qty: 0,
    grn_number: '',
    remarks: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [poRes, vendRes, itemRes] = await Promise.all([
        axios.get(`${API}/procurement/pos`),
        axios.get(`${API}/vendors`),
        axios.get(`${API}/items`)
      ]);
      // Filter only outsourced POs that are not received
      setPos(poRes.data.filter(po => po.status !== 'RECEIVED'));
      setVendors(vendRes.data);
      setItems(itemRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const getVendorName = (id) => vendors.find(v => v.id === id)?.name || id;
  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
  };

  const openGRNDialog = (po) => {
    setCreatingGRN(po);
    setGrnData({
      received_qty: po.qty,
      rejected_qty: 0,
      grn_number: `GRN-${Date.now()}`,
      remarks: ''
    });
  };

  const createGRN = async () => {
    if (!creatingGRN) return;

    if (grnData.received_qty <= 0) {
      toast.error('Received quantity must be greater than 0');
      return;
    }

    try {
      const response = await axios.post(`${API}/grn/create`, {
        po_id: creatingGRN.id,
        po_number: creatingGRN.po_number,
        vendor_id: creatingGRN.vendor_id,
        item_id: creatingGRN.item_id,
        ...grnData
      });
      
      toast.success(`GRN created! ${grnData.received_qty} units added to inventory`);
      setCreatingGRN(null);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create GRN');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'DRAFT': return 'bg-yellow-100 text-yellow-800';
      case 'SENT': return 'bg-blue-100 text-blue-800';
      case 'CONFIRMED': return 'bg-green-100 text-green-800';
      case 'RECEIVED': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const confirmedPOs = pos.filter(p => p.status === 'CONFIRMED');
  const otherPOs = pos.filter(p => p.status !== 'CONFIRMED');

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
        <div>
          <p className="font-medium text-blue-900">Goods Receipt Note (GRN) - Purchase Receipts</p>
          <p className="text-sm text-blue-700 mt-1">
            <strong>Flow:</strong> When materials arrive from vendors, create GRN to receive goods and update inventory.<br/>
            <strong>Rule:</strong> Only OUTSOURCE and HYBRID items can have GRN entries. INHOUSE items use Production Execution.
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Pending Receipt</p>
                <p className="text-2xl font-bold text-orange-600">{confirmedPOs.length}</p>
              </div>
              <Truck className="w-8 h-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Total POs</p>
                <p className="text-2xl font-bold text-slate-900">{pos.length}</p>
              </div>
              <FileCheck className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Awaiting Qty</p>
                <p className="text-2xl font-bold text-slate-900">
                  {confirmedPOs.reduce((sum, po) => sum + po.qty, 0).toFixed(0)}
                </p>
              </div>
              <Package className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="grn-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-slate-600" />
            <div>
              <CardTitle>Goods Receipt Note (GRN) Creation</CardTitle>
              <CardDescription>Receive purchased materials and update inventory</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="confirmed">
            <TabsList>
              <TabsTrigger value="confirmed">Ready for Receipt ({confirmedPOs.length})</TabsTrigger>
              <TabsTrigger value="all">All POs ({pos.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="confirmed">
              {confirmedPOs.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  No confirmed POs ready for receipt. Check Procurement tab.
                </div>
              ) : (
                <div className="overflow-auto max-h-[500px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PO Number</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Item</TableHead>
                        <TableHead>Need Date</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {confirmedPOs.map((po) => (
                        <TableRow key={po.id} data-testid={`grn-po-${po.id}`}>
                          <TableCell className="font-medium">{po.po_number}</TableCell>
                          <TableCell>{getVendorName(po.vendor_id)}</TableCell>
                          <TableCell className="text-sm">{getItemInfo(po.item_id)}</TableCell>
                          <TableCell>{po.need_date}</TableCell>
                          <TableCell className="text-right font-semibold">{po.qty}</TableCell>
                          <TableCell>
                            <Badge className={getStatusColor(po.status)}>{po.status}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              onClick={() => openGRNDialog(po)}
                              data-testid={`create-grn-${po.id}`}
                              className="bg-green-600 hover:bg-green-700"
                            >
                              <FileCheck className="w-4 h-4 mr-1" />
                              Create GRN
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            <TabsContent value="all">
              <div className="overflow-auto max-h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>PO Number</TableHead>
                      <TableHead>Vendor</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Order Date</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pos.map((po) => (
                      <TableRow key={po.id}>
                        <TableCell className="font-medium">{po.po_number}</TableCell>
                        <TableCell>{getVendorName(po.vendor_id)}</TableCell>
                        <TableCell className="text-sm">{getItemInfo(po.item_id)}</TableCell>
                        <TableCell>{po.order_date}</TableCell>
                        <TableCell className="text-right font-semibold">{po.qty}</TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(po.status)}>{po.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* GRN Creation Dialog */}
      {creatingGRN && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-[600px]">
            <CardHeader>
              <CardTitle>Create GRN - {creatingGRN.po_number}</CardTitle>
              <CardDescription>
                Vendor: {getVendorName(creatingGRN.vendor_id)}<br/>
                Item: {getItemInfo(creatingGRN.item_id)}<br/>
                PO Qty: {creatingGRN.qty}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">GRN Number</label>
                  <Input
                    value={grnData.grn_number}
                    onChange={(e) => setGrnData({ ...grnData, grn_number: e.target.value })}
                    data-testid="input-grn-number"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Received Quantity (OK - Add to Inventory)</label>
                  <Input
                    type="number"
                    value={grnData.received_qty}
                    onChange={(e) => setGrnData({ ...grnData, received_qty: parseFloat(e.target.value) })}
                    data-testid="input-received-qty"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Rejected Quantity (Quality Issues)</label>
                  <Input
                    type="number"
                    value={grnData.rejected_qty}
                    onChange={(e) => setGrnData({ ...grnData, rejected_qty: parseFloat(e.target.value) })}
                    data-testid="input-rejected-qty"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Remarks</label>
                  <Input
                    value={grnData.remarks}
                    onChange={(e) => setGrnData({ ...grnData, remarks: e.target.value })}
                    placeholder="Optional remarks"
                    data-testid="input-remarks"
                  />
                </div>
                <div className="bg-green-50 border border-green-200 rounded p-3">
                  <p className="text-sm font-medium text-green-900">
                    ✓ {grnData.received_qty} units will be added to Plant Warehouse inventory
                  </p>
                  {grnData.rejected_qty > 0 && (
                    <p className="text-sm font-medium text-red-600 mt-1">
                      ✗ {grnData.rejected_qty} units rejected (not added to inventory)
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={createGRN}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    data-testid="confirm-grn-btn"
                  >
                    <FileCheck className="w-4 h-4 mr-2" />
                    Create GRN & Update Inventory
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setCreatingGRN(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default GRNModule;
