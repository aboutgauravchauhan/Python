import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Building2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const VendorMaster = () => {
  const [vendors, setVendors] = useState([]);
  const [deleteDialog, setDeleteDialog] = useState({ open: false, vendor: null });
  const [newVendor, setNewVendor] = useState({
    name: '',
    code: '',
    type: 'LOCAL',
    lead_time_days: 3,
    milk_run_freq: 'DAILY',
    quality_by: 'METALMAN'
  });

  useEffect(() => {
    fetchVendors();
  }, []);

  const fetchVendors = async () => {
    try {
      const response = await axios.get(`${API}/vendors`);
      setVendors(response.data);
    } catch (error) {
      console.error('Error fetching vendors:', error);
    }
  };

  const handleCreate = async () => {
    if (!newVendor.name || !newVendor.code) {
      toast.error('Name and code are required');
      return;
    }

    try {
      await axios.post(`${API}/vendors`, newVendor);
      toast.success('Vendor created successfully');
      setNewVendor({ name: '', code: '', type: 'LOCAL', lead_time_days: 3, milk_run_freq: 'DAILY', quality_by: 'METALMAN' });
      fetchVendors();
    } catch (error) {
      toast.error('Failed to create vendor');
    }
  };

  const handleDeleteClick = (vendor) => {
    setDeleteDialog({ open: true, vendor });
  };

  const handleDeleteConfirm = async () => {
    try {
      await axios.delete(`${API}/vendors/${deleteDialog.vendor.id}`);
      toast.success('Vendor deleted successfully');
      setDeleteDialog({ open: false, vendor: null });
      fetchVendors();
    } catch (error) {
      const errorMsg = error.response?.data?.detail || 'Failed to delete vendor';
      toast.error(errorMsg);
    }
  };

  return (
    <div className="space-y-6">
      <Card data-testid="vendor-create-card">
        <CardHeader>
          <CardTitle>Add New Vendor</CardTitle>
          <CardDescription>Register a new vendor for procurement</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Vendor Name</label>
              <Input
                data-testid="input-vendor-name"
                placeholder="Steel Works Ltd"
                value={newVendor.name}
                onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Code</label>
              <Input
                data-testid="input-vendor-code"
                placeholder="SWL"
                value={newVendor.code}
                onChange={(e) => setNewVendor({ ...newVendor, code: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Type</label>
              <Select value={newVendor.type} onValueChange={(value) => setNewVendor({ ...newVendor, type: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOCAL">Local</SelectItem>
                  <SelectItem value="REMOTE">Remote</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Lead Time (days)</label>
              <Input
                data-testid="input-vendor-lead-time"
                type="number"
                value={newVendor.lead_time_days}
                onChange={(e) => setNewVendor({ ...newVendor, lead_time_days: parseInt(e.target.value) })}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Milk Run Frequency</label>
              <Select value={newVendor.milk_run_freq} onValueChange={(value) => setNewVendor({ ...newVendor, milk_run_freq: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DAILY">Daily</SelectItem>
                  <SelectItem value="WEEKLY">Weekly</SelectItem>
                  <SelectItem value="BIWEEKLY">Bi-weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Quality By</label>
              <Select value={newVendor.quality_by} onValueChange={(value) => setNewVendor({ ...newVendor, quality_by: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="VENDOR">Vendor</SelectItem>
                  <SelectItem value="METALMAN">Metalman (In-house)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button data-testid="create-vendor-btn" onClick={handleCreate} className="w-full">
            <Plus className="w-4 h-4 mr-2" />
            Create Vendor
          </Button>
        </CardContent>
      </Card>

      <Card data-testid="vendor-list-card">
        <CardHeader>
          <CardTitle>
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              All Vendors ({vendors.length})
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Lead Time</TableHead>
                <TableHead>Milk Run</TableHead>
                <TableHead>Quality By</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vendors.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-slate-500">
                    No vendors found. Create your first vendor above.
                  </TableCell>
                </TableRow>
              ) : (
                vendors.map((vendor) => (
                  <TableRow key={vendor.id} data-testid={`vendor-row-${vendor.id}`}>
                    <TableCell className="font-medium">{vendor.name}</TableCell>
                    <TableCell>{vendor.code}</TableCell>
                    <TableCell>
                      <Badge variant={vendor.type === 'LOCAL' ? 'default' : 'secondary'}>{vendor.type}</Badge>
                    </TableCell>
                    <TableCell>{vendor.lead_time_days} days</TableCell>
                    <TableCell>{vendor.milk_run_freq}</TableCell>
                    <TableCell>{vendor.quality_by}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteClick(vendor)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialog.open} onOpenChange={(open) => setDeleteDialog({ open, vendor: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Vendor?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete vendor <strong>{deleteDialog.vendor?.name}</strong>? 
              This action cannot be undone. The vendor cannot be deleted if it's referenced in any purchase orders or item sourcing.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default VendorMaster;
