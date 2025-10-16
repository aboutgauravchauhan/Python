import { useState, useEffect } from 'react';
import axios from 'axios';
import { TrendingUp, Layers } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MrpView = () => {
  const [requirements, setRequirements] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [reqRes, itemRes] = await Promise.all([
        axios.get(`${API}/mrp/requirements`),
        axios.get(`${API}/items`)
      ]);
      setRequirements(reqRes.data);
      setItems(itemRes.data);
    } catch (error) {
      console.error('Error fetching MRP data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getItemInfo = (id) => {
    const item = items.find(i => i.id === id);
    return item ? `${item.part_number} - ${item.description}` : id;
  };

  const getItemCategory = (id) => {
    const item = items.find(i => i.id === id);
    return item?.category || 'N/A';
  };

  const getLevelBadgeColor = (level) => {
    if (level === 0) return 'bg-blue-100 text-blue-800';
    if (level === 1) return 'bg-green-100 text-green-800';
    if (level === 2) return 'bg-orange-100 text-orange-800';
    return 'bg-gray-100 text-gray-800';
  };

  return (
    <Card data-testid="mrp-requirements-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-slate-600" />
          <div>
            <CardTitle>MRP Requirements</CardTitle>
            <CardDescription>Material requirements from BOM explosion with lead times</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-center py-8 text-slate-500">Loading...</div>
        ) : requirements.length === 0 ? (
          <div data-testid="no-requirements" className="text-center py-8 text-slate-500">
            No MRP requirements. Run MRP first.
          </div>
        ) : (
          <div className="overflow-auto max-h-[500px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Level</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Need Date</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requirements.map((req) => (
                  <TableRow key={req.id} data-testid={`mrp-row-${req.id}`}>
                    <TableCell>
                      <Badge className={getLevelBadgeColor(req.level)}>
                        <Layers className="w-3 h-3 mr-1" />
                        L{req.level}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{getItemInfo(req.item_id)}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{getItemCategory(req.item_id)}</Badge>
                    </TableCell>
                    <TableCell>{req.need_date}</TableCell>
                    <TableCell className="text-right font-semibold">{req.qty}</TableCell>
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

export default MrpView;
