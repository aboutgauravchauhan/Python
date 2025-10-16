import { useState, useEffect } from 'react';
import axios from 'axios';
import { FileText, Building } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProcurementView = () => {
  const [pos, setPos] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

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

  const getVendorName = (id) => vendors.find(v => v.id === id)?.name || id;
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

  return (
    <Card data-testid="procurement-pos-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-slate-600" />
          <div>
            <CardTitle>Purchase Orders</CardTitle>
            <CardDescription>Generated POs with SOB% allocation and lead times</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-center py-8 text-slate-500">Loading...</div>
        ) : pos.length === 0 ? (
          <div data-testid="no-pos" className="text-center py-8 text-slate-500">
            No purchase orders. Generate POs first.
          </div>
        ) : (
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
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pos.map((po) => (
                  <TableRow key={po.id} data-testid={`po-row-${po.id}`}>
                    <TableCell className="font-medium">{po.po_number}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Building className="w-4 h-4 text-slate-400" />
                        {getVendorName(po.vendor_id)}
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
                      <Badge className={getStatusColor(po.status)}>{po.status}</Badge>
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

export default ProcurementView;
