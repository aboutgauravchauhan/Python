import { useState, useEffect } from 'react';
import axios from 'axios';
import { Package, Cog } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProductionView = () => {
  const [wos, setWos] = useState([]);
  const [items, setItems] = useState([]);
  const [machines, setMachines] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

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

  return (
    <Card data-testid="production-orders-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Package className="w-5 h-5 text-slate-600" />
          <div>
            <CardTitle>Production Work Orders</CardTitle>
            <CardDescription>In-house production orders with machine and skill assignments</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-center py-8 text-slate-500">Loading...</div>
        ) : wos.length === 0 ? (
          <div data-testid="no-wos" className="text-center py-8 text-slate-500">
            No work orders. Run production planning first.
          </div>
        ) : (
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
                {wos.map((wo) => (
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
        )}
      </CardContent>
    </Card>
  );
};

export default ProductionView;
