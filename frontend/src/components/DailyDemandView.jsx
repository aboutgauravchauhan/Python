import { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const DailyDemandView = () => {
  const [demands, setDemands] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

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

  const getCustomerName = (id) => customers.find(c => c.id === id)?.name || id;
  const getItemDesc = (id) => items.find(i => i.id === id)?.description || id;

  return (
    <Card data-testid="daily-demand-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-slate-600" />
          <div>
            <CardTitle>Daily Demand Schedule</CardTitle>
            <CardDescription>Auto-generated from monthly schedules (excludes holidays)</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-center py-8 text-slate-500">Loading...</div>
        ) : demands.length === 0 ? (
          <div data-testid="no-demands" className="text-center py-8 text-slate-500">
            No daily demands yet. Upload monthly schedules first.
          </div>
        ) : (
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
                {demands.map((demand) => (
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
        )}
      </CardContent>
    </Card>
  );
};

export default DailyDemandView;
