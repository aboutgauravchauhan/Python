import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Pencil, Trash2, GitBranch, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const BomMaster = () => {
  const [boms, setBoms] = useState([]);
  const [items, setItems] = useState([]);
  const [newBom, setNewBom] = useState({
    parent_item_id: '',
    child_item_id: '',
    qty_per: 1,
    operation_seq: 1
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [bomRes, itemRes] = await Promise.all([
        axios.get(`${API}/boms`),
        axios.get(`${API}/items`)
      ]);
      setBoms(bomRes.data);
      setItems(itemRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const handleCreate = async () => {
    if (!newBom.parent_item_id || !newBom.child_item_id) {
      toast.error('Parent and child items are required');
      return;
    }

    if (newBom.parent_item_id === newBom.child_item_id) {
      toast.error('Parent and child cannot be the same item');
      return;
    }

    try {
      await axios.post(`${API}/boms`, newBom);
      toast.success('BOM entry created successfully (ECN applied)');
      setNewBom({ parent_item_id: '', child_item_id: '', qty_per: 1, operation_seq: 1 });
      fetchData();
    } catch (error) {
      toast.error('Failed to create BOM entry');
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

  return (
    <div className="space-y-6">
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
        <div>
          <p className="font-medium text-yellow-900">Engineering Change Notice (ECN) Management</p>
          <p className="text-sm text-yellow-700">Use this section to add, modify, or remove BOM entries when ECNs are received. Changes take effect immediately in MRP calculations.</p>
        </div>
      </div>

      <Card data-testid="bom-create-card">
        <CardHeader>
          <CardTitle>Add BOM Entry (ECN)</CardTitle>
          <CardDescription>Define parent-child relationship with quantity per assembly</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Parent Item</label>
              <Select
                data-testid="select-parent-item"
                value={newBom.parent_item_id}
                onValueChange={(value) => setNewBom({ ...newBom, parent_item_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select parent" />
                </SelectTrigger>
                <SelectContent>
                  {items.filter(i => i.category !== 'RM').map(item => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.part_number} - {item.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Child Item (Component)</label>
              <Select
                data-testid="select-child-item"
                value={newBom.child_item_id}
                onValueChange={(value) => setNewBom({ ...newBom, child_item_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select child" />
                </SelectTrigger>
                <SelectContent>
                  {items.map(item => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.part_number} - {item.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Qty Per Assembly</label>
              <Input
                data-testid="input-qty-per"
                type="number"
                step="0.1"
                min="0"
                value={newBom.qty_per}
                onChange={(e) => setNewBom({ ...newBom, qty_per: parseFloat(e.target.value) })}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Operation Seq</label>
              <Input
                data-testid="input-operation-seq"
                type="number"
                min="1"
                value={newBom.operation_seq}
                onChange={(e) => setNewBom({ ...newBom, operation_seq: parseInt(e.target.value) })}
              />
            </div>
          </div>

          <Button data-testid="create-bom-btn" onClick={handleCreate} className="w-full bg-green-600 hover:bg-green-700">
            <Plus className="w-4 h-4 mr-2" />
            Add BOM Entry (Apply ECN)
          </Button>
        </CardContent>
      </Card>

      <Card data-testid="bom-list-card">
        <CardHeader>
          <CardTitle>Bill of Materials ({boms.length} entries)</CardTitle>
          <CardDescription>Complete BOM structure with all parent-child relationships</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto max-h-[500px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Parent Item</TableHead>
                  <TableHead>Parent Category</TableHead>
                  <TableHead>
                    <div className="flex items-center gap-2">
                      <GitBranch className="w-4 h-4" />
                      Child Item (Component)
                    </div>
                  </TableHead>
                  <TableHead>Child Category</TableHead>
                  <TableHead className="text-right">Qty Per</TableHead>
                  <TableHead>Op. Seq</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {boms.map((bom) => (
                  <TableRow key={bom.id} data-testid={`bom-row-${bom.id}`}>
                    <TableCell className="font-medium">{getItemInfo(bom.parent_item_id)}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{getItemCategory(bom.parent_item_id)}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{getItemInfo(bom.child_item_id)}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{getItemCategory(bom.child_item_id)}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">{bom.qty_per}</TableCell>
                    <TableCell>{bom.operation_seq}</TableCell>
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

export default BomMaster;
