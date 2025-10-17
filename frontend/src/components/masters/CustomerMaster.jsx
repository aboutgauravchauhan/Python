import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const CustomerMaster = () => {
  const [customers, setCustomers] = useState([]);
  const [newCustomer, setNewCustomer] = useState({ name: '', code: '', contact_email: '' });

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      const response = await axios.get(`${API}/customers`);
      setCustomers(response.data);
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const handleCreate = async () => {
    if (!newCustomer.name || !newCustomer.code) {
      toast.error('Name and code are required');
      return;
    }

    try {
      await axios.post(`${API}/customers`, newCustomer);
      toast.success('Customer created successfully');
      setNewCustomer({ name: '', code: '', contact_email: '' });
      fetchCustomers();
    } catch (error) {
      toast.error('Failed to create customer');
    }
  };

  return (
    <div className="space-y-6">
      <Card data-testid="customer-create-card">
        <CardHeader>
          <CardTitle>Add New Customer</CardTitle>
          <CardDescription>Register a new customer for demand planning</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Customer Name</label>
              <Input
                data-testid="input-customer-name"
                placeholder="Maruti Suzuki"
                value={newCustomer.name}
                onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Code</label>
              <Input
                data-testid="input-customer-code"
                placeholder="MSIL"
                value={newCustomer.code}
                onChange={(e) => setNewCustomer({ ...newCustomer, code: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Contact Email</label>
              <Input
                data-testid="input-customer-email"
                type="email"
                placeholder="orders@maruti.com"
                value={newCustomer.contact_email}
                onChange={(e) => setNewCustomer({ ...newCustomer, contact_email: e.target.value })}
              />
            </div>
          </div>
          <Button data-testid="create-customer-btn" onClick={handleCreate} className="w-full">
            <Plus className="w-4 h-4 mr-2" />
            Create Customer
          </Button>
        </CardContent>
      </Card>

      <Card data-testid="customer-list-card">
        <CardHeader>
          <CardTitle>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              All Customers ({customers.length})
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Contact Email</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((customer) => (
                <TableRow key={customer.id} data-testid={`customer-row-${customer.id}`}>
                  <TableCell className="font-medium">{customer.name}</TableCell>
                  <TableCell>{customer.code}</TableCell>
                  <TableCell>{customer.contact_email || 'N/A'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default CustomerMaster;
