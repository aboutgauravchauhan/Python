import { useState, useEffect } from 'react';
import axios from 'axios';
import { Package, Cog, Filter, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProductionView = () => {
  const [wos, setWos] = useState([]);
  const [filteredWos, setFilteredWos] = useState([]);
  const [items, setItems] = useState([]);
  const [machines, setMachines] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    wo_number: '',
    item_id: '',
    prod_date: '',
    machine_id: '',
    skill_id: '',
    status: '',
    plan_qty_min: '',
    plan_qty_max: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [wos, filters]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [woRes, itemRes, machRes, skillRes] = await Promise.all([
        axios.get(`${API}/production/orders`),
        axios.get(`${API}/items`),
        axios.get(`${API}/machines`),
        axios.get(`${API}/skills`)
      ]);
      setWos(woRes.data);
      setItems(itemRes.data);
      setMachines(machRes.data);
      setSkills(skillRes.data);
    } catch (error) {
      console.error('Error fetching production data:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...wos];

    if (filters.wo_number) {
      filtered = filtered.filter(w => w.wo_number.toLowerCase().includes(filters.wo_number.toLowerCase()));
    }

    if (filters.item_id) {
      filtered = filtered.filter(w => w.item_id === filters.item_id);
    }

    if (filters.prod_date) {
      filtered = filtered.filter(w => w.prod_date.includes(filters.prod_date));
    }

    if (filters.machine_id) {
      filtered = filtered.filter(w => w.machine_id === filters.machine_id);
    }

    if (filters.skill_id) {
      filtered = filtered.filter(w => w.skill_id === filters.skill_id);
    }

    if (filters.status) {
      filtered = filtered.filter(w => w.status === filters.status);
    }

    if (filters.plan_qty_min) {
      filtered = filtered.filter(w => w.plan_qty >= parseFloat(filters.plan_qty_min));
    }

    if (filters.plan_qty_max) {
      filtered = filtered.filter(w => w.plan_qty <= parseFloat(filters.plan_qty_max));
    }

    setFilteredWos(filtered);
  };

  const clearFilters = () => {
    setFilters({
      wo_number: '',
      item_id: '',
      prod_date: '',
      machine_id: '',
      skill_id: '',
      status: '',
      plan_qty_min: '',
      plan_qty_max: ''
    });
  };

  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
  };

  const getMachineName = (id) => machines.find(m => m.id === id)?.name || 'N/A';
  const getSkillName = (id) => skills.find(s => s.id === id)?.name || 'N/A';

  const getStatusColor = (status) => {
    switch (status) {
      case 'PLANNED': return 'bg-blue-100 text-blue-800';
      case 'RUNNING': return 'bg-orange-100 text-orange-800';
      case 'COMPLETED': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const hasActiveFilters = Object.values(filters).some(v => v !== '');
  const uniqueStatuses = ['PLANNED', 'RUNNING', 'COMPLETED'];

  return (
    <Card data-testid="production-orders-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-slate-600" />
            <div>
              <CardTitle>Production Work Orders</CardTitle>
              <CardDescription>In-house production orders with machine and skill assignments</CardDescription>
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
              <label className="text-xs font-medium mb-1 block text-slate-600">WO Number</label>
              <Input
                data-testid="filter-wo-number"
                placeholder="Search WO..."
                value={filters.wo_number}
                onChange={(e) => setFilters({ ...filters, wo_number: e.target.value })}
                className="h-9"
              />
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
              <label className="text-xs font-medium mb-1 block text-slate-600">Production Date</label>
              <Input
                data-testid="filter-prod-date"
                type="date"
                value={filters.prod_date}
                onChange={(e) => setFilters({ ...filters, prod_date: e.target.value })}
                className="h-9"
              />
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
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Machine</label>
              <Select
                data-testid="filter-machine"
                value={filters.machine_id}
                onValueChange={(value) => setFilters({ ...filters, machine_id: value })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All machines" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All machines</SelectItem>
                  {machines.map(m => (
                    <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Skill</label>
              <Select
                data-testid="filter-skill"
                value={filters.skill_id}
                onValueChange={(value) => setFilters({ ...filters, skill_id: value })}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="All skills" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All skills</SelectItem>
                  {skills.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Plan Qty Min</label>
              <Input
                data-testid="filter-plan-qty-min"
                type="number"
                placeholder="Min"
                value={filters.plan_qty_min}
                onChange={(e) => setFilters({ ...filters, plan_qty_min: e.target.value })}
                className="h-9"
              />
            </div>
            <div>
              <label className="text-xs font-medium mb-1 block text-slate-600">Plan Qty Max</label>
              <Input
                data-testid="filter-plan-qty-max"
                type="number"
                placeholder="Max"
                value={filters.plan_qty_max}
                onChange={(e) => setFilters({ ...filters, plan_qty_max: e.target.value })}
                className="h-9"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-8 text-slate-500">Loading...</div>
        ) : filteredWos.length === 0 ? (
          <div data-testid="no-wos" className="text-center py-8 text-slate-500">
            {hasActiveFilters ? 'No work orders match the selected filters.' : 'No work orders. Run production planning first.'}
          </div>
        ) : (
          <div>
            <div className="mb-2 text-sm text-slate-600">
              Showing <strong>{filteredWos.length}</strong> of <strong>{wos.length}</strong> records
            </div>
            <div className="overflow-auto max-h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>WO Number</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Prod Date</TableHead>
                    <TableHead className="text-right">Plan Qty</TableHead>
                    <TableHead>Machine</TableHead>
                    <TableHead>Skill</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredWos.map((wo) => (
                    <TableRow key={wo.id} data-testid={`wo-row-${wo.id}`}>
                      <TableCell className="font-medium">{wo.wo_number}</TableCell>
                      <TableCell className="text-sm">{getItemInfo(wo.item_id)}</TableCell>
                      <TableCell>{wo.prod_date}</TableCell>
                      <TableCell className="text-right font-semibold">{wo.plan_qty}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Cog className="w-4 h-4 text-slate-400" />
                          {getMachineName(wo.machine_id)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-purple-50">{getSkillName(wo.skill_id)}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(wo.status)}>{wo.status}</Badge>
                      </TableCell>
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

export default ProductionView;
