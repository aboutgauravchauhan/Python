import { useState, useEffect } from 'react';
import axios from 'axios';
import { FileText, Building, Filter, X, Truck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProcurementView = () => {
  const [pos, setPos] = useState([]);
  const [filteredPos, setFilteredPos] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    po_number: '',
    vendor_id: '',
    item_id: '',
    order_date: '',
    need_date: '',
    status: '',
    sob_tag: '',
    qty_min: '',
    qty_max: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [pos, filters]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [poRes, vendRes, itemRes] = await Promise.all([
        axios.get(`${API}/procurement/pos`),
        axios.get(`${API}/vendors`),
        axios.get(`${API}/items`)
      ]);
      setPos(poRes.data);
      setVendors(vendRes.data);
      setItems(itemRes.data);
    } catch (error) {
      console.error('Error fetching procurement data:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...pos];

    if (filters.po_number) {
      filtered = filtered.filter(p => p.po_number.toLowerCase().includes(filters.po_number.toLowerCase()));
    }

    if (filters.vendor_id) {
      filtered = filtered.filter(p => p.vendor_id === filters.vendor_id);
    }

    if (filters.item_id) {
      filtered = filtered.filter(p => p.item_id === filters.item_id);
    }

    if (filters.order_date) {
      filtered = filtered.filter(p => p.order_date.includes(filters.order_date));
    }

    if (filters.need_date) {
      filtered = filtered.filter(p => p.need_date.includes(filters.need_date));
    }

    if (filters.status) {
      filtered = filtered.filter(p => p.status === filters.status);
    }

    if (filters.sob_tag) {
      filtered = filtered.filter(p => p.sob_tag.includes(filters.sob_tag));
    }

    if (filters.qty_min) {
      filtered = filtered.filter(p => p.qty >= parseFloat(filters.qty_min));
    }

    if (filters.qty_max) {
      filtered = filtered.filter(p => p.qty <= parseFloat(filters.qty_max));
    }

    setFilteredPos(filtered);
  };

  const clearFilters = () => {
    setFilters({
      po_number: '',
      vendor_id: '',
      item_id: '',
      order_date: '',
      need_date: '',
      status: '',
      sob_tag: '',
      qty_min: '',
      qty_max: ''
    });
  };

  const getVendorName = (id) => vendors.find(v => v.id === id)?.name || id;
  const getVendorInfo = (id) => vendors.find(v => v.id === id) || {};
  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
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

  const hasActiveFilters = Object.values(filters).some(v => v !== '');
  const uniqueStatuses = ['DRAFT', 'SENT', 'CONFIRMED', 'RECEIVED'];

  return (
    <Card data-testid="procurement-pos-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-slate-600" />
            <div>
              <CardTitle>Purchase Orders with Milk Run Details</CardTitle>
              <CardDescription>Generated POs with SOB% allocation, lead times, and milk run schedules</CardDescription>
            </div>
          </div>
          {hasActiveFilters && (
            <Button variant="outline" size="sm" onClick={clearFilters} data-testid="clear-filters-btn">
              <X className="w-4 h-4 mr-2" />
              Clear Filters
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* Filter Section */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Filter className="w-4 h-4 text-slate-600" />
            <h3 className="font-semibold text-sm text-slate-700">Filters</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3">
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">PO Number</label>
              <Input
                data-testid="filter-po-number"
                placeholder="Search PO..."
                value={filters.po_number}
                onChange={(e) => setFilters({ ...filters, po_number: e.target.value })}
                className="h-9"
              />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Vendor</label>
              <Select
                data-testid="filter-vendor"
                value={filters.vendor_id}
                onValueChange={(value) => setFilters({ ...filters, vendor_id: value })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All vendors" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All vendors</SelectItem>
                  {vendors.map(v => (
                    <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Item</label>
              <Select
                data-testid="filter-item"
                value={filters.item_id}
                onValueChange={(value) => setFilters({ ...filters, item_id: value })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All items" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All items</SelectItem>
                  {items.map(i => (
                    <SelectItem key={i.id} value={i.id}>{i.part_number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Status</label>
              <Select
                data-testid="filter-status"
                value={filters.status}
                onValueChange={(value) => setFilters({ ...filters, status: value })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {uniqueStatuses.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Order Date</label>
              <Input
                data-testid="filter-order-date"
                type="date"
                value={filters.order_date}
                onChange={(e) => setFilters({ ...filters, order_date: e.target.value })}
                className="h-9"
              />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Need Date</label>
              <Input
                data-testid="filter-need-date"
                type="date"
                value={filters.need_date}
                onChange={(e) => setFilters({ ...filters, need_date: e.target.value })}
                className="h-9"
              />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">SOB%</label>
              <Input
                data-testid="filter-sob"
                placeholder="e.g. 60%"
                value={filters.sob_tag}
                onChange={(e) => setFilters({ ...filters, sob_tag: e.target.value })}
                className="h-9"
              />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Qty Min</label>
              <Input
                data-testid="filter-qty-min"
                type="number"
                placeholder="Min"
                value={filters.qty_min}
                onChange={(e) => setFilters({ ...filters, qty_min: e.target.value })}
                className="h-9"
              />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Qty Max</label>
              <Input
                data-testid="filter-qty-max"
                type="number"
                placeholder="Max"
                value={filters.qty_max}
                onChange={(e) => setFilters({ ...filters, qty_max: e.target.value })}
                className="h-9"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-8 text-slate-500">Loading...</div>
        ) : filteredPos.length === 0 ? (
          <div data-testid="no-pos" className="text-center py-8 text-slate-500">
            {hasActiveFilters ? 'No purchase orders match the selected filters.' : 'No purchase orders. Generate POs first.'}
          </div>
        ) : (
          <div>
            <div className="mb-2 text-sm text-slate-600">
              Showing <strong>{filteredPos.length}</strong> of <strong>{pos.length}</strong> records
            </div>
            <div className="overflow-auto max-h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PO Number</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Order Date</TableHead>
                    <TableHead>Need Date</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead>SOB%</TableHead>
                    <TableHead>
                      <div className="flex items-center gap-1">
                        <Truck className="w-4 h-4" />
                        Milk Run
                      </div>
                    </TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPos.map((po) => {
                    const vendorInfo = getVendorInfo(po.vendor_id);
                    return (
                      <TableRow key={po.id} data-testid={`po-row-${po.id}`}>
                        <TableCell className="font-medium">{po.po_number}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Building className="w-4 h-4 text-slate-400" />
                            <div>
                              <div>{getVendorName(po.vendor_id)}</div>
                              <div className="text-xs text-slate-500">{vendorInfo.type}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{getItemInfo(po.item_id)}</TableCell>
                        <TableCell>{po.order_date}</TableCell>
                        <TableCell>{po.need_date}</TableCell>
                        <TableCell className="text-right font-semibold">{po.qty}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="bg-blue-50">{po.sob_tag}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="bg-green-50 text-green-700">
                            <Truck className="w-3 h-3 mr-1" />
                            {vendorInfo.milk_run_freq || 'N/A'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(po.status)}>{po.status}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ProcurementView;
