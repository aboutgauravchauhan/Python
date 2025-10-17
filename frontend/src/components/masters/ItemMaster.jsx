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
    category: 'RM',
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
      setNewItem({ part_number: '', description: '', category: 'RM', uom: 'EA', cycle_time_hrs: 0 });
      fetchItems();
    } catch (error) {
      toast.error('Failed to create item');
    }
  };

  const getCategoryColor = (category) => {
    switch (category) {
      case 'FG': return 'bg-green-100 text-green-800';
      case 'SFG': return 'bg-orange-100 text-orange-800';
      case 'RM': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      <Card data-testid="item-create-card">
        <CardHeader>
          <CardTitle>Add New Item</CardTitle>
          <CardDescription>Create a new item (RM/SFG/FG)</CardDescription>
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
                  <SelectItem value="FG">FG (Finished Goods)</SelectItem>
                  <SelectItem value="SFG">SFG (Semi-Finished)</SelectItem>
                  <SelectItem value="RM">RM (Raw Material)</SelectItem>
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Part Number</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>UOM</TableHead>
                  <TableHead>Cycle Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id} data-testid={`item-row-${item.id}`}>
                    <TableCell className="font-medium">{item.part_number}</TableCell>
                    <TableCell>{item.description}</TableCell>
                    <TableCell>
                      <Badge className={getCategoryColor(item.category)}>{item.category}</Badge>
                    </TableCell>
                    <TableCell>{item.uom}</TableCell>
                    <TableCell>{item.cycle_time_hrs || 0} hrs</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ItemMaster;
