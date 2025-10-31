import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Filter, Download, TrendingUp, TrendingDown, ArrowRightLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const TransactionManagement = () => {
  const [transactions, setTransactions] = useState([]);
  const [movementTypes, setMovementTypes] = useState({});
  const [items, setItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [customers, setCustomers] = useState([]);
  
  const [createDialog, setCreateDialog] = useState(false);
  const [filters, setFilters] = useState({
    item_id: '',
    warehouse_id: '',
    movement_type: '',
    start_date: '',
    end_date: ''
  });

  const [newTransaction, setNewTransaction] = useState({
    movement_type: '',
    item_id: '',
    warehouse_id: '',
    qty: 1,
    reference: '',
    remarks: '',
    txn_date: new Date().toISOString().split('T')[0],
    to_warehouse_id: '',
    vendor_id: '',
    customer_id: '',
    cost_center: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [txnRes, typeRes, itemRes, whRes, vendorRes, customerRes] = await Promise.all([
        axios.get(`${API}/transactions/manual`),
        axios.get(`${API}/transactions/movement-types`),
        axios.get(`${API}/items`),
        axios.get(`${API}/warehouses`),
        axios.get(`${API}/vendors`),
        axios.get(`${API}/customers`)
      ]);
      
      setTransactions(txnRes.data);
      setMovementTypes(typeRes.data);
      setItems(itemRes.data);
      setWarehouses(whRes.data);
      setVendors(vendorRes.data);
      setCustomers(customerRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load transaction data');
    }
  };

  const handleFilter = async () => {
    try {
      const params = {};
      if (filters.item_id) params.item_id = filters.item_id;
      if (filters.warehouse_id) params.warehouse_id = filters.warehouse_id;
      if (filters.movement_type) params.movement_type = filters.movement_type;
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      
      const res = await axios.get(`${API}/transactions/manual`, { params });
      setTransactions(res.data);
    } catch (error) {
      toast.error('Failed to apply filters');
    }
  };

  const handleCreate = async () => {
    if (!newTransaction.movement_type || !newTransaction.item_id || !newTransaction.warehouse_id) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      await axios.post(`${API}/transactions/manual`, newTransaction);
      toast.success('Transaction created successfully');
      setCreateDialog(false);
      setNewTransaction({
        movement_type: '',
        item_id: '',
        warehouse_id: '',
        qty: 1,
        reference: '',
        remarks: '',
        txn_date: new Date().toISOString().split('T')[0],
        to_warehouse_id: '',
        vendor_id: '',
        customer_id: '',
        cost_center: ''
      });
      fetchData();
    } catch (error) {
      const errorMsg = error.response?.data?.detail || 'Failed to create transaction';
      toast.error(errorMsg);
    }
  };

  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
  };

  const getWarehouseName = (id) => {
    const wh = warehouses.find(w => w.id === id);
    return wh ? wh.name : id;
  };

  const getDirectionIcon = (direction) => {
    if (direction === 'receipt') return <TrendingUp className="w-4 h-4 text-green-600" />;
    if (direction === 'issue') return <TrendingDown className="w-4 h-4 text-red-600" />;
    return <ArrowRightLeft className="w-4 h-4 text-blue-600" />;
  };

  const getDirectionBadge = (direction) => {
    const colors = {
      'receipt': 'bg-green-100 text-green-800',
      'issue': 'bg-red-100 text-red-800',
      'transfer': 'bg-blue-100 text-blue-800'
    };
    return colors[direction] || 'bg-gray-100 text-gray-800';
  };

  const selectedMovementConfig = movementTypes[newTransaction.movement_type] || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Transaction Management</h2>
          <p className="text-slate-600">SAP-style movement types for inventory transactions</p>
        </div>
        <Button onClick={() => setCreateDialog(true)} className="bg-green-600 hover:bg-green-700">
          <Plus className="w-4 h-4 mr-2" />
          Create Transaction
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Total Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{transactions.length}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Receipts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-green-600" />
              <div className="text-2xl font-bold text-green-600">
                {transactions.filter(t => t.direction === 'receipt').length}
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">Issues</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-red-600" />
              <div className="text-2xl font-bold text-red-600">
                {transactions.filter(t => t.direction === 'issue').length}
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-slate-600">SKUs Affected</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Set(transactions.map(t => t.item_id)).size}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            <CardTitle>Filters</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Item</label>
              <select
                className="w-full border border-slate-300 rounded-md p-2"
                value={filters.item_id}
                onChange={(e) => setFilters({ ...filters, item_id: e.target.value })}
              >
                <option value="">All Items</option>
                {items.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.part_number}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Warehouse</label>
              <select
                className="w-full border border-slate-300 rounded-md p-2"
                value={filters.warehouse_id}
                onChange={(e) => setFilters({ ...filters, warehouse_id: e.target.value })}
              >
                <option value="">All Warehouses</option>
                {warehouses.map(wh => (
                  <option key={wh.id} value={wh.id}>{wh.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Movement Type</label>
              <select
                className="w-full border border-slate-300 rounded-md p-2"
                value={filters.movement_type}
                onChange={(e) => setFilters({ ...filters, movement_type: e.target.value })}
              >
                <option value="">All Types</option>
                {Object.entries(movementTypes).map(([code, config]) => (
                  <option key={code} value={code}>
                    {code} - {config.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">From Date</label>
              <Input
                type="date"
                value={filters.start_date}
                onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">To Date</label>
              <Input
                type="date"
                value={filters.end_date}
                onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
              />
            </div>
          </div>
          
          <div className="flex gap-2 mt-4">
            <Button onClick={handleFilter}>Apply Filters</Button>
            <Button
              variant="outline"
              onClick={() => {
                setFilters({ item_id: '', warehouse_id: '', movement_type: '', start_date: '', end_date: '' });
                fetchData();
              }}
            >
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Transactions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>Complete audit trail with running balance</CardDescription>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <p>No transactions found. Create your first transaction above.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Date</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Movement Type</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Direction</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Item</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Warehouse</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold">Quantity</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold">Running Balance</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Reference</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transactions.map((txn) => (
                    <tr key={txn.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-sm">{txn.txn_date}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{txn.movement_type}</Badge>
                          <span className="text-sm">{txn.movement_name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {getDirectionIcon(txn.direction)}
                          <Badge className={getDirectionBadge(txn.direction)}>
                            {txn.direction}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">{getItemInfo(txn.item_id)}</td>
                      <td className="px-4 py-3 text-sm">{getWarehouseName(txn.warehouse_id)}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-semibold ${txn.direction === 'receipt' ? 'text-green-600' : 'text-red-600'}`}>
                          {txn.direction === 'receipt' ? '+' : '-'}{txn.qty}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold">{txn.running_balance}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{txn.reference || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{txn.remarks || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Transaction Dialog */}
      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Manual Transaction</DialogTitle>
            <DialogDescription>
              Record inventory movement using SAP movement types
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Movement Type *</label>
                <select
                  className="w-full border border-slate-300 rounded-md p-2"
                  value={newTransaction.movement_type}
                  onChange={(e) => setNewTransaction({ ...newTransaction, movement_type: e.target.value })}
                >
                  <option value="">Select movement type...</option>
                  <optgroup label="Receipts (↑)">
                    <option value="101">101 - GR from PO (Vendor)</option>
                    <option value="501">501 - GR without PO</option>
                    <option value="531">531 - GR from Production</option>
                    <option value="711">711 - Return from Customer</option>
                  </optgroup>
                  <optgroup label="Issues (↓)">
                    <option value="201">201 - GI to Cost Center</option>
                    <option value="261">261 - GI to Production Order</option>
                    <option value="601">601 - GI to Customer (Dispatch)</option>
                    <option value="551">551 - Scrapping</option>
                  </optgroup>
                  <optgroup label="Transfers">
                    <option value="311">311 - Transfer Posting (From)</option>
                    <option value="312">312 - Transfer Posting (To)</option>
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Transaction Date *</label>
                <Input
                  type="date"
                  value={newTransaction.txn_date}
                  onChange={(e) => setNewTransaction({ ...newTransaction, txn_date: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Item *</label>
                <select
                  className="w-full border border-slate-300 rounded-md p-2"
                  value={newTransaction.item_id}
                  onChange={(e) => setNewTransaction({ ...newTransaction, item_id: e.target.value })}
                >
                  <option value="">Select item...</option>
                  {items.map(item => (
                    <option key={item.id} value={item.id}>
                      [{item.category}] {item.part_number} - {item.description}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Warehouse *</label>
                <select
                  className="w-full border border-slate-300 rounded-md p-2"
                  value={newTransaction.warehouse_id}
                  onChange={(e) => setNewTransaction({ ...newTransaction, warehouse_id: e.target.value })}
                >
                  <option value="">Select warehouse...</option>
                  {warehouses.map(wh => (
                    <option key={wh.id} value={wh.id}>{wh.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Quantity *</label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  value={newTransaction.qty}
                  onChange={(e) => setNewTransaction({ ...newTransaction, qty: parseFloat(e.target.value) })}
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Reference</label>
                <Input
                  type="text"
                  placeholder="PO/WO/Invoice number"
                  value={newTransaction.reference}
                  onChange={(e) => setNewTransaction({ ...newTransaction, reference: e.target.value })}
                />
              </div>
            </div>

            {/* Conditional fields based on movement type */}
            {selectedMovementConfig.requires?.includes('vendor_id') && (
              <div>
                <label className="text-sm font-medium mb-2 block">Vendor *</label>
                <select
                  className="w-full border border-slate-300 rounded-md p-2"
                  value={newTransaction.vendor_id}
                  onChange={(e) => setNewTransaction({ ...newTransaction, vendor_id: e.target.value })}
                >
                  <option value="">Select vendor...</option>
                  {vendors.map(v => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
              </div>
            )}

            {selectedMovementConfig.requires?.includes('customer_id') && (
              <div>
                <label className="text-sm font-medium mb-2 block">Customer *</label>
                <select
                  className="w-full border border-slate-300 rounded-md p-2"
                  value={newTransaction.customer_id}
                  onChange={(e) => setNewTransaction({ ...newTransaction, customer_id: e.target.value })}
                >
                  <option value="">Select customer...</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}

            {selectedMovementConfig.requires?.includes('cost_center') && (
              <div>
                <label className="text-sm font-medium mb-2 block">Cost Center *</label>
                <Input
                  type="text"
                  placeholder="e.g., CC-001"
                  value={newTransaction.cost_center}
                  onChange={(e) => setNewTransaction({ ...newTransaction, cost_center: e.target.value })}
                />
              </div>
            )}

            {selectedMovementConfig.requires?.includes('to_warehouse_id') && (
              <div>
                <label className="text-sm font-medium mb-2 block">To Warehouse *</label>
                <select
                  className="w-full border border-slate-300 rounded-md p-2"
                  value={newTransaction.to_warehouse_id}
                  onChange={(e) => setNewTransaction({ ...newTransaction, to_warehouse_id: e.target.value })}
                >
                  <option value="">Select destination warehouse...</option>
                  {warehouses.map(wh => (
                    <option key={wh.id} value={wh.id}>{wh.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-sm font-medium mb-2 block">Remarks</label>
              <Input
                type="text"
                placeholder="Additional notes..."
                value={newTransaction.remarks}
                onChange={(e) => setNewTransaction({ ...newTransaction, remarks: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} className="bg-green-600 hover:bg-green-700">
              <Plus className="w-4 h-4 mr-2" />
              Create Transaction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TransactionManagement;
