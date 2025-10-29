import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Pencil, Trash2, GitBranch, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';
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

// Recursive BOM Tree Node Component
const BomTreeNode = ({ item, items, boms, level, expandedItems, toggleExpand, onEdit, onDelete }) => {
  const children = boms.filter(b => b.parent_item_id === item.id);
  const isExpanded = expandedItems[`tree-${item.id}`];
  const hasChildren = children.length > 0;

  const getCategoryColor = (category) => {
    const colors = {
      'FG': 'bg-green-100 text-green-800',
      'SFG': 'bg-blue-100 text-blue-800',
      'RM': 'bg-orange-100 text-orange-800',
      'BOP': 'bg-purple-100 text-purple-800',
      'RM-Sheet': 'bg-orange-100 text-orange-800',
      'RM-Tube': 'bg-orange-100 text-orange-800',
      'RM-Bar': 'bg-orange-100 text-orange-800'
    };
    return colors[category] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-2">
      <div 
        className={`flex items-center gap-2 p-2 rounded hover:bg-slate-50 ${level > 0 ? 'ml-6' : ''}`}
      >
        <div 
          className="flex items-center gap-2 flex-1 cursor-pointer"
          onClick={() => hasChildren && toggleExpand(`tree-${item.id}`)}
        >
          {hasChildren ? (
            isExpanded ? <ChevronDown className="w-4 h-4 text-slate-600" /> : <ChevronRight className="w-4 h-4 text-slate-600" />
          ) : (
            <div className="w-4 h-4" />
          )}
          
          <Badge className={getCategoryColor(item.category)}>
            {item.category}
          </Badge>
          
          <span className="font-medium text-sm">{item.part_number}</span>
          <span className="text-sm text-slate-600">{item.description}</span>
          
          {hasChildren && (
            <Badge variant="outline" className="ml-auto">
              {children.length} component{children.length !== 1 ? 's' : ''}
            </Badge>
          )}
        </div>
      </div>

      {isExpanded && hasChildren && (
        <div className="border-l-2 border-slate-200 ml-2 pl-2 space-y-1">
          {children.map(bomEntry => {
            const childItem = items.find(i => i.id === bomEntry.child_item_id);
            if (!childItem) return null;
            
            return (
              <div key={bomEntry.id} className="space-y-1">
                <div className="flex items-center gap-2 text-sm ml-6 p-1 hover:bg-slate-50 rounded">
                  <span className="font-semibold text-blue-600">→ Qty: {bomEntry.qty_per}</span>
                  <span className="text-xs text-slate-400">Op: {bomEntry.operation_seq}</span>
                  <div className="ml-auto flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0"
                      onClick={() => onEdit(bomEntry)}
                    >
                      <Pencil className="w-3 h-3 text-blue-600" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0"
                      onClick={() => onDelete(bomEntry.id)}
                    >
                      <Trash2 className="w-3 h-3 text-red-600" />
                    </Button>
                  </div>
                </div>
                <BomTreeNode 
                  item={childItem} 
                  items={items} 
                  boms={boms} 
                  level={level + 1}
                  expandedItems={expandedItems}
                  toggleExpand={toggleExpand}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const BomMaster = () => {
  const [boms, setBoms] = useState([]);
  const [items, setItems] = useState([]);
  const [expandedItems, setExpandedItems] = useState({});
  const [editingBom, setEditingBom] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({ open: false, bomId: null });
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

    // Check if parent is FG and already has BOM entries
    const parentItem = items.find(i => i.id === newBom.parent_item_id);
    if (parentItem?.category === 'FG') {
      const existingBoms = boms.filter(b => b.parent_item_id === newBom.parent_item_id);
      if (existingBoms.length > 0) {
        toast.error('This finished good already has a BOM. Only one BOM is allowed per FG. Please edit the existing BOM instead.');
        return;
      }
    }

    try {
      await axios.post(`${API}/boms`, newBom);
      toast.success('BOM entry created successfully (ECN applied)');
      setNewBom({ parent_item_id: '', child_item_id: '', qty_per: 1, operation_seq: 1 });
      fetchData();
    } catch (error) {
      const errorMsg = error.response?.data?.detail || 'Failed to create BOM entry';
      toast.error(errorMsg);
    }
  };

  const handleUpdate = async (bomId) => {
    const bom = boms.find(b => b.id === bomId);
    if (!bom) return;

    try {
      await axios.put(`${API}/boms/${bomId}`, editingBom);
      toast.success('BOM entry updated successfully');
      setEditingBom(null);
      fetchData();
    } catch (error) {
      toast.error('Failed to update BOM entry');
    }
  };

  const handleDelete = async (bomId) => {
    try {
      await axios.delete(`${API}/boms/${bomId}`);
      toast.success('BOM entry deleted successfully');
      setDeleteDialog({ open: false, bomId: null });
      fetchData();
    } catch (error) {
      toast.error('Failed to delete BOM entry');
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

  // Group BOMs by parent item (Finished Goods)
  const finishedGoods = items.filter(i => i.category === 'FG');
  const bomsByParent = {};
  finishedGoods.forEach(fg => {
    bomsByParent[fg.id] = boms.filter(b => b.parent_item_id === fg.id);
  });

  const toggleExpand = (itemId) => {
    setExpandedItems(prev => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const startEdit = (bom) => {
    setEditingBom({ ...bom });
  };

  const cancelEdit = () => {
    setEditingBom(null);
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
              <label className="text-sm font-medium mb-2 block">Parent Item (FG/SFG)</label>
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
                      [{item.category}] {item.part_number} - {item.description}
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
                      [{item.category}] {item.part_number} - {item.description}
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
          <CardTitle>Bill of Materials - Grouped by Finished Goods</CardTitle>
          <CardDescription>Click on finished goods to expand and view their BOM structure</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {finishedGoods.map(fg => {
              const fgBoms = bomsByParent[fg.id] || [];
              const isExpanded = expandedItems[fg.id];

              return (
                <div key={fg.id} className="border rounded-lg">
                  <div
                    className="flex items-center justify-between p-4 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors"
                    onClick={() => toggleExpand(fg.id)}
                    data-testid={`fg-header-${fg.id}`}
                  >
                    <div className="flex items-center gap-3">
                      {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                      <div>
                        <p className="font-semibold text-slate-900">{fg.part_number}</p>
                        <p className="text-sm text-slate-600">{fg.description}</p>
                      </div>
                    </div>
                    <Badge className="bg-green-100 text-green-800">
                      {fgBoms.length} component{fgBoms.length !== 1 ? 's' : ''}
                    </Badge>
                  </div>

                  {isExpanded && (
                    <div className="p-4">
                      {fgBoms.length === 0 ? (
                        <p className="text-center text-slate-500 py-4">No BOM entries for this item. Add components above.</p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Child Item (Component)</TableHead>
                              <TableHead>Category</TableHead>
                              <TableHead className="text-right">Qty Per</TableHead>
                              <TableHead>Op. Seq</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {fgBoms.map((bom) => (
                              <TableRow key={bom.id} data-testid={`bom-row-${bom.id}`}>
                                {editingBom?.id === bom.id ? (
                                  <>
                                    <TableCell colSpan={2}>
                                      <Select
                                        value={editingBom.child_item_id}
                                        onValueChange={(value) => setEditingBom({ ...editingBom, child_item_id: value })}
                                      >
                                        <SelectTrigger>
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {items.map(item => (
                                            <SelectItem key={item.id} value={item.id}>
                                              [{item.category}] {item.part_number} - {item.description}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </TableCell>
                                    <TableCell>
                                      <Input
                                        type="number"
                                        step="0.1"
                                        value={editingBom.qty_per}
                                        onChange={(e) => setEditingBom({ ...editingBom, qty_per: parseFloat(e.target.value) })}
                                      />
                                    </TableCell>
                                    <TableCell>
                                      <Input
                                        type="number"
                                        value={editingBom.operation_seq}
                                        onChange={(e) => setEditingBom({ ...editingBom, operation_seq: parseInt(e.target.value) })}
                                      />
                                    </TableCell>
                                    <TableCell className="text-right">
                                      <div className="flex items-center justify-end gap-2">
                                        <Button size="sm" onClick={() => handleUpdate(bom.id)} className="bg-green-600 hover:bg-green-700">
                                          Save
                                        </Button>
                                        <Button size="sm" variant="outline" onClick={cancelEdit}>
                                          Cancel
                                        </Button>
                                      </div>
                                    </TableCell>
                                  </>
                                ) : (
                                  <>
                                    <TableCell className="font-medium">{getItemInfo(bom.child_item_id)}</TableCell>
                                    <TableCell>
                                      <Badge variant="outline">{getItemCategory(bom.child_item_id)}</Badge>
                                    </TableCell>
                                    <TableCell className="text-right font-semibold">{bom.qty_per}</TableCell>
                                    <TableCell>{bom.operation_seq}</TableCell>
                                    <TableCell className="text-right">
                                      <div className="flex items-center justify-end gap-2">
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => startEdit(bom)}
                                          data-testid={`edit-bom-${bom.id}`}
                                        >
                                          <Pencil className="w-4 h-4 text-blue-600" />
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => setDeleteDialog({ open: true, bomId: bom.id })}
                                          data-testid={`delete-bom-${bom.id}`}
                                        >
                                          <Trash2 className="w-4 h-4 text-red-600" />
                                        </Button>
                                      </div>
                                    </TableCell>
                                  </>
                                )}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Multi-Level BOM Tree View */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-purple-600" />
            <CardTitle>Multi-Level BOM Tree (Hierarchical View)</CardTitle>
          </div>
          <CardDescription>
            Expandable tree showing complete BOM hierarchy: FG → SFG → RM/BOP. Edit or delete components directly in the tree.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {finishedGoods.map(fg => (
              <div key={`tree-${fg.id}`} className="border-l-4 border-purple-500 pl-4">
                <BomTreeNode 
                  item={fg} 
                  items={items} 
                  boms={boms} 
                  level={0}
                  expandedItems={expandedItems}
                  toggleExpand={toggleExpand}
                  onEdit={startEdit}
                  onDelete={(bomId) => setDeleteDialog({ open: true, bomId })}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialog.open} onOpenChange={(open) => setDeleteDialog({ open, bomId: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete BOM Entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this BOM entry. This action cannot be undone and will affect MRP calculations.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleDelete(deleteDialog.bomId)}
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

export default BomMaster;
