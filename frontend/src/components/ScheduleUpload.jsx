import { useState, useEffect } from 'react';
import axios from 'axios';
import { Upload, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ScheduleUpload = ({ onUploadSuccess }) => {
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [schedulesToUpload, setSchedulesToUpload] = useState([]);
  const [uploadedSchedules, setUploadedSchedules] = useState([]);
  const [newSchedule, setNewSchedule] = useState({
    customer_id: '',
    item_id: '',
    start_date: '',
    end_date: '',
    qty: 0
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchMasterData();
    fetchSchedules();
  }, []);

  const fetchMasterData = async () => {
    try {
      const [custRes, itemRes] = await Promise.all([
        axios.get(`${API}/customers`),
        axios.get(`${API}/items`)
      ]);
      setCustomers(custRes.data);
      setItems(itemRes.data.filter(i => i.category === 'FG'));
    } catch (error) {
      console.error('Error fetching master data:', error);
    }
  };

  const fetchSchedules = async () => {
    try {
      const response = await axios.get(`${API}/schedule/monthly`);
      setUploadedSchedules(response.data);
    } catch (error) {
      console.error('Error fetching schedules:', error);
    }
  };

  const handleAddSchedule = () => {
    if (!newSchedule.customer_id || !newSchedule.item_id || !newSchedule.start_date || 
        !newSchedule.end_date || newSchedule.qty <= 0) {
      toast.error('Please fill all fields');
      return;
    }

    // Validate date range
    if (new Date(newSchedule.end_date) < new Date(newSchedule.start_date)) {
      toast.error('End date must be after start date');
      return;
    }

    const scheduleToAdd = {
      ...newSchedule,
      temp_id: Date.now()
    };

    setSchedulesToUpload([...schedulesToUpload, scheduleToAdd]);
    setNewSchedule({
      customer_id: '',
      item_id: '',
      start_date: '',
      end_date: '',
      qty: 0
    });
  };

  const handleRemoveSchedule = (tempId) => {
    setSchedulesToUpload(schedulesToUpload.filter(s => s.temp_id !== tempId));
  };

  const handleUpload = async () => {
    if (schedulesToUpload.length === 0) {
      toast.error('No schedules to upload');
      return;
    }

    setLoading(true);
    try {
      const payload = schedulesToUpload.map(s => ({
        customer_id: s.customer_id,
        item_id: s.item_id,
        start_date: s.start_date,
        end_date: s.end_date,
        qty: parseInt(s.qty)
      }));

      const response = await axios.post(`${API}/schedule/upload`, payload);
      toast.success(`Uploaded ${response.data.uploaded} schedules, created ${response.data.daily_created} daily demands`);
      setSchedulesToUpload([]);
      fetchSchedules();
      if (onUploadSuccess) onUploadSuccess();
    } catch (error) {
      toast.error('Upload failed: ' + (error.response?.data?.detail || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSchedule = async (scheduleId) => {
    if (!window.confirm('Delete this schedule and its related daily demands?')) return;
    
    try {
      await axios.delete(`${API}/schedule/${scheduleId}`);
      toast.success('Schedule deleted');
      fetchSchedules();
      if (onUploadSuccess) onUploadSuccess();
    } catch (error) {
      toast.error('Failed to delete schedule');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear ALL schedules, daily demands, and MRP requirements? This cannot be undone!')) return;
    
    setLoading(true);
    try {
      const response = await axios.delete(`${API}/schedule/all`);
      toast.success(`Cleared: ${response.data.schedules_deleted} schedules, ${response.data.daily_demands_deleted} demands, ${response.data.mrp_requirements_deleted} MRP records`);
      fetchSchedules();
      if (onUploadSuccess) onUploadSuccess();
    } catch (error) {
      toast.error('Failed to clear data');
    } finally {
      setLoading(false);
    }
  };

  const getCustomerName = (id) => customers.find(c => c.id === id)?.name || id;
  const getItemDesc = (id) => items.find(i => i.id === id)?.description || id;

  return (
    <div className="space-y-6">
      <Card data-testid="schedule-entry-card">
        <CardHeader>
          <CardTitle>Add Schedule with Date Range</CardTitle>
          <CardDescription>Enter customer demand for a specific date range (time series)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Customer *</label>
              <Select
                data-testid="select-customer"
                value={newSchedule.customer_id}
                onValueChange={(value) => setNewSchedule({ ...newSchedule, customer_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select customer" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Item (FG) *</label>
              <Select
                data-testid="select-item"
                value={newSchedule.item_id}
                onValueChange={(value) => setNewSchedule({ ...newSchedule, item_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select item" />
                </SelectTrigger>
                <SelectContent>
                  {items.map(i => (
                    <SelectItem key={i.id} value={i.id}>{i.description}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Start Date *</label>
              <Input
                data-testid="input-start-date"
                type="date"
                value={newSchedule.start_date}
                onChange={(e) => setNewSchedule({ ...newSchedule, start_date: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">End Date *</label>
              <Input
                data-testid="input-end-date"
                type="date"
                value={newSchedule.end_date}
                onChange={(e) => setNewSchedule({ ...newSchedule, end_date: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Total Quantity *</label>
              <Input
                data-testid="input-qty"
                type="number"
                min="0"
                value={newSchedule.qty}
                onChange={(e) => setNewSchedule({ ...newSchedule, qty: e.target.value })}
              />
            </div>
          </div>

          <Button data-testid="add-schedule-btn" onClick={handleAddSchedule} className="w-full">
            <Plus className="w-4 h-4 mr-2" />
            Add to List
          </Button>
        </CardContent>
      </Card>

      {schedulesToUpload.length > 0 && (
        <Card data-testid="schedule-list-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Schedules to Upload</CardTitle>
                <CardDescription>{schedulesToUpload.length} schedule(s) ready</CardDescription>
              </div>
              <Button
                data-testid="upload-schedules-btn"
                onClick={handleUpload}
                disabled={loading}
                className="bg-green-600 hover:bg-green-700"
              >
                <Upload className="w-4 h-4 mr-2" />
                Upload All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedulesToUpload.map((schedule) => (
                  <TableRow key={schedule.temp_id || schedule.id}>
                    <TableCell>{getCustomerName(schedule.customer_id)}</TableCell>
                    <TableCell>{getItemDesc(schedule.item_id)}</TableCell>
                    <TableCell>{schedule.start_date || schedule.month_year}</TableCell>
                    <TableCell>{schedule.end_date || '-'}</TableCell>
                    <TableCell>{schedule.qty}</TableCell>
                    <TableCell>
                      <Button
                        data-testid={`remove-schedule-${schedule.temp_id}`}
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveSchedule(schedule.temp_id)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Uploaded Schedules */}
      {uploadedSchedules.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Uploaded Schedules</CardTitle>
                <CardDescription>{uploadedSchedules.length} schedule(s) in database</CardDescription>
              </div>
              <Button
                onClick={handleClearAll}
                disabled={loading}
                variant="destructive"
                size="sm"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Clear All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {uploadedSchedules.map((schedule) => (
                  <TableRow key={schedule.id}>
                    <TableCell>{getCustomerName(schedule.customer_id)}</TableCell>
                    <TableCell>{getItemDesc(schedule.item_id)}</TableCell>
                    <TableCell>{schedule.start_date || schedule.month_year || '-'}</TableCell>
                    <TableCell>{schedule.end_date || '-'}</TableCell>
                    <TableCell>{schedule.qty}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteSchedule(schedule.id)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ScheduleUpload;
