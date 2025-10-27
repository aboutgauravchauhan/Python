import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Pencil, Trash2, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ItemMaster = () => {
  const [items, setItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [newItem, setNewItem] = useState({
    part_number: '',
    description: '',
    category: 'RM-Bar',
    uom: 'EA',
    cycle_time_hrs: 0
  });

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    try {
      const response = await axios.get(`${API}/items`);
      setItems(response.data);
    } catch (error) {
      console.error('Error fetching items:', error);
    }
  };

  const handleCreate = async () => {
    if (!newItem.part_number || !newItem.description) {
      toast.error('Part number and description are required');
      return;
    }

    try {
      await axios.post(`${API}/items`, newItem);
      toast.success('Item created successfully');
      setNewItem({ part_number: '', description: '', category: 'RM-Bar', uom: 'EA', cycle_time_hrs: 0 });
      fetchItems();
    } catch (error) {
      toast.error('Failed to create item');
    }
  };

  const getCategoryColor = (category) => {
    switch (category) {
      case 'FG': return 'bg-green-100 text-green-800';
      case 'SFG': return 'bg-orange-100 text-orange-800';
      case 'BOP': return 'bg-purple-100 text-purple-800';
      case 'RM-Sheet': return 'bg-blue-100 text-blue-800';
      case 'RM-Tube': return 'bg-cyan-100 text-cyan-800';
      case 'RM-Bar': return 'bg-indigo-100 text-indigo-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getCategoryDescription = (category) => {
    switch (category) {
      case 'FG': return 'Finished Goods';
      case 'SFG': return 'Semi-Finished (Make/Buy)';
      case 'BOP': return 'Bought-Out Parts (Buy Only)';
      case 'RM-Sheet': return 'Raw Material - Sheet';
      case 'RM-Tube': return 'Raw Material - Tube';
      case 'RM-Bar': return 'Raw Material - Bar';
      default: return category;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="font-medium text-blue-900 mb-2">Item Category Guidelines</p>
        <div className="text-sm text-blue-700 space-y-1">
          <p>• <strong>FG (Finished Goods):</strong> Final products sold to customers</p>
          <p>• <strong>SFG (Semi-Finished):</strong> Can be manufactured in-house OR purchased from vendors</p>
          <p>• <strong>BOP (Bought-Out Parts):</strong> MUST be purchased from vendors only (no in-house manufacturing)</p>
          <p>• <strong>RM-Sheet/Tube/Bar:</strong> Raw materials purchased from vendors</p>
        </div>
      </div>

      <Card data-testid="item-create-card">
        <CardHeader>
          <CardTitle>Add New Item</CardTitle>
          <CardDescription>Create a new item with appropriate category</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Part Number</label>
              <Input
                data-testid="input-part-number"
                placeholder="BRK-001"
                value={newItem.part_number}
                onChange={(e) => setNewItem({ ...newItem, part_number: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Description</label>
              <Input
                data-testid="input-description"
                placeholder="Brake Assembly"
                value={newItem.description}
                onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Category</label>
              <Select
                data-testid="select-category"
                value={newItem.category}
                onValueChange={(value) => setNewItem({ ...newItem, category: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FG">FG - Finished Goods</SelectItem>
                  <SelectItem value="SFG">SFG - Semi-Finished (Make/Buy)</SelectItem>
                  <SelectItem value="BOP">BOP - Bought-Out Parts (Buy Only)</SelectItem>
                  <SelectItem value="RM-Sheet">RM-Sheet - Raw Material Sheet</SelectItem>
                  <SelectItem value="RM-Tube">RM-Tube - Raw Material Tube</SelectItem>
                  <SelectItem value="RM-Bar">RM-Bar - Raw Material Bar</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">UOM</label>
              <Input
                data-testid="input-uom"
                placeholder="EA/KG"
                value={newItem.uom}
                onChange={(e) => setNewItem({ ...newItem, uom: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Cycle Time (hrs)</label>
              <Input
                data-testid="input-cycle-time"
                type="number"
                step="0.1"
                value={newItem.cycle_time_hrs}
                onChange={(e) => setNewItem({ ...newItem, cycle_time_hrs: parseFloat(e.target.value) })}
              />
            </div>
          </div>

          <Button data-testid="create-item-btn" onClick={handleCreate} className="w-full bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" />
            Create Item
          </Button>
        </CardContent>
      </Card>

      <Card data-testid="item-list-card">
        <CardHeader>
          <CardTitle>All Items ({items.length})</CardTitle>
          <CardDescription>View and manage all items in the system</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto max-h-[500px]">
            <table className="w-full caption-bottom text-sm">
              <thead className="[&_tr]:border-b">
                <tr className="border-b transition-colors hover:bg-muted/50">
                  <th className="h-10 px-2 text-left align-middle font-medium">Part Number</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Description</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Category</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">UOM</th>
                  <th className="h-10 px-2 text-left align-middle font-medium">Cycle Time</th>
                </tr>
              </thead>
              <tbody className="[&_tr:last-child]:border-0">
                {items.map((item) => (
                  <tr key={item.id} data-testid={`item-row-${item.id}`} className="border-b transition-colors hover:bg-muted/50">
                    <td className="p-2 align-middle font-medium">{item.part_number}</td>
                    <td className="p-2 align-middle">{item.description}</td>
                    <td className="p-2 align-middle">
                      <Badge className={getCategoryColor(item.category)} title={getCategoryDescription(item.category)}>
                        {item.category}
                      </Badge>
                    </td>
                    <td className="p-2 align-middle">{item.uom}</td>
                    <td className="p-2 align-middle">{item.cycle_time_hrs || 0} hrs</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ItemMaster;
