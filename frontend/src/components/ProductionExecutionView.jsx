import { useState, useEffect } from 'react';
import axios from 'axios';
import { Package, CheckCircle, Play, X, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Progress } from '@/components/ui/progress';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProductionExecutionView = () => {
  const [wos, setWos] = useState([]);
  const [completedWos, setCompletedWos] = useState([]);
  const [items, setItems] = useState([]);
  const [machines, setMachines] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [completingWO, setCompletingWO] = useState(null);
  const [completionData, setCompletionData] = useState({
    good_qty: 0,
    scrap_qty: 0,
    warehouse_id: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [woRes, itemRes, machRes, whRes] = await Promise.all([
        axios.get(`${API}/production/orders`),
        axios.get(`${API}/items`),
        axios.get(`${API}/machines`),
        axios.get(`${API}/warehouses`)
      ]);
      // Separate pending and completed work orders
      setWos(woRes.data.filter(w => w.status !== 'COMPLETED'));
      setCompletedWos(woRes.data.filter(w => w.status === 'COMPLETED'));
      setItems(itemRes.data);
      setMachines(machRes.data);
      setWarehouses(whRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
  };

  const getMachineName = (id) => machines.find(m => m.id === id)?.name || 'N/A';

  const startProduction = async (woId) => {
    try {
      await axios.post(`${API}/production/start/${woId}`);
      toast.success('Production started');
      fetchData();
    } catch (error) {
      toast.error('Failed to start production');
    }
  };

  const openCompleteDialog = (wo) => {
    setCompletingWO(wo);
    setCompletionData({
      good_qty: wo.plan_qty,
      scrap_qty: 0,
      warehouse_id: warehouses.length > 0 ? warehouses[0].id : ''
    });
  };

  const completeProduction = async () => {
    if (!completingWO) return;

    if (completionData.good_qty <= 0) {
      toast.error('Good quantity must be greater than 0');
      return;
    }

    if (!completionData.warehouse_id) {
      toast.error('Please select a warehouse');
      return;
    }

    try {
      await axios.post(`${API}/production/complete/${completingWO.id}`, completionData);
      toast.success(`Production completed! ${completionData.good_qty} units added to inventory`);
      setCompletingWO(null);
      fetchData();
    } catch (error) {
      toast.error('Failed to complete production');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'PLANNED': return 'bg-blue-100 text-blue-800';
      case 'RUNNING': return 'bg-orange-100 text-orange-800';
      case 'COMPLETED': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const plannedWOs = wos.filter(w => w.status === 'PLANNED');
  const runningWOs = wos.filter(w => w.status === 'RUNNING');

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Planned Work Orders</p>
                <p className="text-2xl font-bold text-blue-600">{plannedWOs.length}</p>
              </div>
              <Package className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Running</p>
                <p className="text-2xl font-bold text-orange-600">{runningWOs.length}</p>
              </div>
              <Play className="w-8 h-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Total Planned Qty</p>
                <p className="text-2xl font-bold text-slate-900">
                  {wos.reduce((sum, w) => sum + w.plan_qty, 0).toFixed(0)}
                </p>
              </div>
              <TrendingUp className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="production-execution-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-slate-600" />
            <div>
              <CardTitle>Production Execution - Complete Work Orders</CardTitle>
              <CardDescription>Start and complete production to update inventory</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {wos.length === 0 ? (
            <div data-testid="no-wos" className="text-center py-8 text-slate-500">
              No active work orders. Run production planning first.
            </div>
          ) : (
            <div className="overflow-auto max-h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>WO Number</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Prod Date</TableHead>
                    <TableHead>Machine</TableHead>
                    <TableHead className="text-right">Plan Qty</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {wos.map((wo) => (
                    <TableRow key={wo.id} data-testid={`wo-exec-row-${wo.id}`}>
                      <TableCell className="font-medium">{wo.wo_number}</TableCell>
                      <TableCell className="text-sm">{getItemInfo(wo.item_id)}</TableCell>
                      <TableCell>{wo.prod_date}</TableCell>
                      <TableCell>{getMachineName(wo.machine_id)}</TableCell>
                      <TableCell className="text-right font-semibold">{wo.plan_qty}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(wo.status)}>{wo.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {wo.status === 'PLANNED' && (
                          <Button
                            size="sm"
                            onClick={() => startProduction(wo.id)}
                            data-testid={`start-wo-${wo.id}`}
                            className="bg-orange-600 hover:bg-orange-700"
                          >
                            <Play className="w-4 h-4 mr-1" />
                            Start
                          </Button>
                        )}
                        {wo.status === 'RUNNING' && (
                          <Button
                            size="sm"
                            onClick={() => openCompleteDialog(wo)}
                            data-testid={`complete-wo-${wo.id}`}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Complete
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Completed Production Section */}
      {completedWos.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <div>
                <CardTitle>Completed Production</CardTitle>
                <CardDescription>Successfully completed work orders with inventory updated</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>WO Number</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Prod Date</TableHead>
                    <TableHead>Machine</TableHead>
                    <TableHead className="text-right">Planned</TableHead>
                    <TableHead className="text-right">Good Qty</TableHead>
                    <TableHead className="text-right">Scrap Qty</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {completedWos.map((wo) => (
                    <TableRow key={wo.id} className="bg-green-50">
                      <TableCell className="font-medium">{wo.wo_number}</TableCell>
                      <TableCell className="text-sm">{getItemInfo(wo.item_id)}</TableCell>
                      <TableCell>{wo.prod_date}</TableCell>
                      <TableCell>{getMachineName(wo.machine_id)}</TableCell>
                      <TableCell className="text-right">{wo.plan_qty}</TableCell>
                      <TableCell className="text-right font-semibold text-green-600">
                        {wo.good_qty || 0}
                      </TableCell>
                      <TableCell className="text-right text-red-600">
                        {wo.scrap_qty || 0}
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-green-100 text-green-800">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          COMPLETED
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
              <p className="text-sm text-green-800">
                <strong>Total Completed:</strong> {completedWos.length} work orders | 
                <strong> Good Quantity:</strong> {completedWos.reduce((sum, w) => sum + (w.good_qty || 0), 0)} units |
                <strong> Scrap:</strong> {completedWos.reduce((sum, w) => sum + (w.scrap_qty || 0), 0)} units
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Completion Dialog */}
      {completingWO && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-[500px]">
            <CardHeader>
              <CardTitle>Complete Production - {completingWO.wo_number}</CardTitle>
              <CardDescription>
                Item: {getItemInfo(completingWO.item_id)}<br/>
                Planned Qty: {completingWO.plan_qty}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="warehouse">Warehouse *</Label>
                  <Select 
                    value={completionData.warehouse_id} 
                    onValueChange={(val) => setCompletionData({ ...completionData, warehouse_id: val })}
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
                <div>
                  <label className="text-sm font-medium mb-2 block">Good Quantity (Added to Inventory)</label>
                  <Input
                    type="number"
                    value={completionData.good_qty}
                    onChange={(e) => setCompletionData({ ...completionData, good_qty: parseFloat(e.target.value) })}
                    data-testid="input-good-qty"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Scrap/Rejection Quantity</label>
                  <Input
                    type="number"
                    value={completionData.scrap_qty}
                    onChange={(e) => setCompletionData({ ...completionData, scrap_qty: parseFloat(e.target.value) })}
                    data-testid="input-scrap-qty"
                  />
                </div>
                <div className="bg-green-50 border border-green-200 rounded p-3">
                  <p className="text-sm font-medium text-green-900">
                    ✓ {completionData.good_qty} units will be added to inventory
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={completeProduction}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    data-testid="confirm-complete-btn"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Complete & Update Inventory
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setCompletingWO(null)}
                    data-testid="cancel-complete-btn"
                  >
                    <X className="w-4 h-4 mr-2" />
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

export default ProductionExecutionView;
