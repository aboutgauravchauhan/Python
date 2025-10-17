import { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, Filter, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DailyDemandView = () => {
  const [demands, setDemands] = useState([]);
  const [filteredDemands, setFilteredDemands] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    date: '',
    customer_id: 'all',
    item_id: 'all',
    qty_min: '',
    qty_max: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [demands, filters]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [demandRes, custRes, itemRes] = await Promise.all([
        axios.get(`${API}/schedule/daily`),
        axios.get(`${API}/customers`),
        axios.get(`${API}/items`)
      ]);
      setDemands(demandRes.data);
      setCustomers(custRes.data);
      setItems(itemRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...demands];

    if (filters.date) {
      filtered = filtered.filter(d => d.demand_date.includes(filters.date));
    }

    if (filters.customer_id && filters.customer_id !== 'all') {
      filtered = filtered.filter(d => d.customer_id === filters.customer_id);
    }

    if (filters.item_id && filters.item_id !== 'all') {
      filtered = filtered.filter(d => d.item_id === filters.item_id);
    }

    if (filters.qty_min) {
      filtered = filtered.filter(d => d.qty >= parseFloat(filters.qty_min));
    }

    if (filters.qty_max) {
      filtered = filtered.filter(d => d.qty <= parseFloat(filters.qty_max));
    }

    setFilteredDemands(filtered);
  };

  const clearFilters = () => {
    setFilters({
      date: '',
      customer_id: 'all',
      item_id: 'all',
      qty_min: '',
      qty_max: ''
    });
  };

  const getCustomerName = (id) => customers.find(c => c.id === id)?.name || id;
  const getItemDesc = (id) => items.find(i => i.id === id)?.description || id;

  const hasActiveFilters = filters.date !== '' || 
    (filters.customer_id !== '' && filters.customer_id !== 'all') || 
    (filters.item_id !== '' && filters.item_id !== 'all') || 
    filters.qty_min !== '' || 
    filters.qty_max !== '';

  return (
    <Card data-testid="daily-demand-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-slate-600" />
            <div>
              <CardTitle>Daily Demand Schedule</CardTitle>
              <CardDescription>Auto-generated from monthly schedules (excludes holidays)</CardDescription>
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
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Date</label>
              <Input
                data-testid="filter-date"
                type="date"
                placeholder="Filter by date"
                value={filters.date}
                onChange={(e) => setFilters({ ...filters, date: e.target.value })}
                className="h-9"
              />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Customer</label>
              <Select
                data-testid="filter-customer"
                value={filters.customer_id}
                onValueChange={(value) => setFilters({ ...filters, customer_id: value })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All customers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All customers</SelectItem>
                  {customers.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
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
                    <SelectItem key={i.id} value={i.id}>{i.part_number} - {i.description}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Qty Min</label>
              <Input
                data-testid="filter-qty-min"
                type="number"
                placeholder="Min qty"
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
                placeholder="Max qty"
                value={filters.qty_max}
                onChange={(e) => setFilters({ ...filters, qty_max: e.target.value })}
                className="h-9"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-8 text-slate-500">Loading...</div>
        ) : filteredDemands.length === 0 ? (
          <div data-testid="no-demands" className="text-center py-8 text-slate-500">
            {hasActiveFilters ? 'No demands match the selected filters.' : 'No daily demands yet. Upload monthly schedules first.'}
          </div>
        ) : (
          <div>
            <div className="mb-2 text-sm text-slate-600">
              Showing <strong>{filteredDemands.length}</strong> of <strong>{demands.length}</strong> records
            </div>
            <div className="overflow-auto max-h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDemands.map((demand) => (
                    <TableRow key={demand.id} data-testid={`demand-row-${demand.id}`}>
                      <TableCell className="font-medium">{demand.demand_date}</TableCell>
                      <TableCell>{getCustomerName(demand.customer_id)}</TableCell>
                      <TableCell>{getItemDesc(demand.item_id)}</TableCell>
                      <TableCell className="text-right font-semibold">{demand.qty}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default DailyDemandView;
