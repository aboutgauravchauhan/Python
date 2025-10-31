import { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Trash2, Edit2, Users, Shield, Check, X, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MODULES = [
  { key: 'schedule', label: 'Schedule' },
  { key: 'demand', label: 'Demand' },
  { key: 'mrp', label: 'MRP' },
  { key: 'procurement', label: 'Procurement' },
  { key: 'shipment', label: 'Shipment' },
  { key: 'grn', label: 'GRN' },
  { key: 'production', label: 'Production' },
  { key: 'dispatch', label: 'Dispatch' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'transactions', label: 'Transactions' },
  { key: 'masters', label: 'Masters' }
];

const ACTIONS = ['view', 'create', 'edit', 'delete'];

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [userDialog, setUserDialog] = useState({ open: false, user: null });
  const [roleDialog, setRoleDialog] = useState({ open: false, role: null });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, type: '', id: null });

  const [newUser, setNewUser] = useState({
    username: '',
    email: '',
    role_id: '',
    is_active: true
  });

  const [newRole, setNewRole] = useState({
    name: '',
    description: '',
    permissions: {}
  });

  useEffect(() => {
    initializeDefaults();
    fetchData();
  }, []);

  const initializeDefaults = async () => {
    try {
      await axios.post(`${API}/roles/init-defaults`);
    } catch (error) {
      console.error('Error initializing defaults:', error);
    }
  };

  const fetchData = async () => {
    try {
      const [usersRes, rolesRes] = await Promise.all([
        axios.get(`${API}/users`),
        axios.get(`${API}/roles`)
      ]);
      setUsers(usersRes.data);
      setRoles(rolesRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load user management data');
    }
  };

  const handleCreateUser = () => {
    setNewUser({ username: '', email: '', role_id: '', is_active: true });
    setUserDialog({ open: true, user: null });
  };

  const handleEditUser = (user) => {
    setNewUser({
      username: user.username,
      email: user.email,
      role_id: user.role_id,
      is_active: user.is_active
    });
    setUserDialog({ open: true, user });
  };

  const handleSaveUser = async () => {
    if (!newUser.username || !newUser.email || !newUser.role_id) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      if (userDialog.user) {
        // Update
        await axios.put(`${API}/users/${userDialog.user.id}`, newUser);
        toast.success('User updated successfully');
      } else {
        // Create
        await axios.post(`${API}/users`, newUser);
        toast.success('User created successfully');
      }
      setUserDialog({ open: false, user: null });
      fetchData();
    } catch (error) {
      const errorMsg = error.response?.data?.detail || 'Failed to save user';
      toast.error(errorMsg);
    }
  };

  const handleToggleUserActive = async (userId) => {
    try {
      await axios.post(`${API}/users/${userId}/toggle-active`);
      toast.success('User status updated');
      fetchData();
    } catch (error) {
      toast.error('Failed to update user status');
    }
  };

  const handleDeleteUser = (userId) => {
    setDeleteDialog({ open: true, type: 'user', id: userId });
  };

  const confirmDelete = async () => {
    try {
      if (deleteDialog.type === 'user') {
        await axios.delete(`${API}/users/${deleteDialog.id}`);
        toast.success('User deleted successfully');
      } else if (deleteDialog.type === 'role') {
        await axios.delete(`${API}/roles/${deleteDialog.id}`);
        toast.success('Role deleted successfully');
      }
      setDeleteDialog({ open: false, type: '', id: null });
      fetchData();
    } catch (error) {
      const errorMsg = error.response?.data?.detail || 'Failed to delete';
      toast.error(errorMsg);
    }
  };

  // Role Management
  const handleCreateRole = () => {
    const defaultPermissions = {};
    MODULES.forEach(module => {
      defaultPermissions[module.key] = {
        view: false,
        create: false,
        edit: false,
        delete: false
      };
    });
    
    setNewRole({ name: '', description: '', permissions: defaultPermissions });
    setRoleDialog({ open: true, role: null });
  };

  const handleEditRole = (role) => {
    setNewRole({
      name: role.name,
      description: role.description || '',
      permissions: role.permissions || {}
    });
    setRoleDialog({ open: true, role });
  };

  const handleSaveRole = async () => {
    if (!newRole.name) {
      toast.error('Please enter role name');
      return;
    }

    try {
      if (roleDialog.role) {
        // Update
        await axios.put(`${API}/roles/${roleDialog.role.id}`, newRole);
        toast.success('Role updated successfully');
      } else {
        // Create
        await axios.post(`${API}/roles`, newRole);
        toast.success('Role created successfully');
      }
      setRoleDialog({ open: false, role: null });
      fetchData();
    } catch (error) {
      const errorMsg = error.response?.data?.detail || 'Failed to save role';
      toast.error(errorMsg);
    }
  };

  const handleDeleteRole = (roleId) => {
    setDeleteDialog({ open: true, type: 'role', id: roleId });
  };

  const updatePermission = (moduleKey, action, value) => {
    setNewRole(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [moduleKey]: {
          ...prev.permissions[moduleKey],
          [action]: value
        }
      }
    }));
  };

  const getRoleName = (roleId) => {
    const role = roles.find(r => r.id === roleId);
    return role ? role.name : roleId;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">User Management</h2>
          <p className="text-slate-600">Manage users, roles, and permissions</p>
        </div>
      </div>

      <Tabs defaultValue="users" className="space-y-4">
        <TabsList>
          <TabsTrigger value="users">
            <Users className="w-4 h-4 mr-2" />
            Users
          </TabsTrigger>
          <TabsTrigger value="roles">
            <Shield className="w-4 h-4 mr-2" />
            Roles & Permissions
          </TabsTrigger>
        </TabsList>

        {/* Users Tab */}
        <TabsContent value="users">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Users</CardTitle>
                  <CardDescription>Manage user accounts and assign roles</CardDescription>
                </div>
                <Button onClick={handleCreateUser} className="bg-green-600 hover:bg-green-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Add User
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {users.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <p>No users yet. Create your first user above.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-sm font-semibold">Username</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold">Email</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold">Role</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold">Status</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {users.map((user) => (
                        <tr key={user.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 text-sm font-medium">{user.username}</td>
                          <td className="px-4 py-3 text-sm">{user.email}</td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">{getRoleName(user.role_id)}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={user.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                              {user.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleEditUser(user)}
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleToggleUserActive(user.id)}
                              >
                                {user.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeleteUser(user.id)}
                              >
                                <Trash2 className="w-4 h-4 text-red-600" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Roles Tab */}
        <TabsContent value="roles">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Roles & Permissions</CardTitle>
                  <CardDescription>Manage roles and their module-level permissions</CardDescription>
                </div>
                <Button onClick={handleCreateRole} className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Custom Role
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {roles.map((role) => (
                  <Card key={role.id} className={role.is_default ? 'border-blue-200 bg-blue-50' : ''}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-lg">{role.name}</CardTitle>
                            {role.is_default && (
                              <Badge className="bg-blue-600">Default</Badge>
                            )}
                          </div>
                          <CardDescription>{role.description}</CardDescription>
                        </div>
                        {!role.is_default && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEditRole(role)}
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDeleteRole(role.id)}
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-xs text-slate-600 space-y-1">
                        <strong>Permissions:</strong>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2">
                          {MODULES.map(module => {
                            const perms = role.permissions?.[module.key] || {};
                            const actions = [];
                            if (perms.view) actions.push('View');
                            if (perms.create) actions.push('Create');
                            if (perms.edit) actions.push('Edit');
                            if (perms.delete) actions.push('Delete');
                            
                            if (actions.length === 0) return null;
                            
                            return (
                              <div key={module.key} className="text-xs bg-white p-2 rounded border">
                                <strong>{module.label}:</strong> {actions.join(', ')}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* User Dialog */}
      <Dialog open={userDialog.open} onOpenChange={(open) => setUserDialog({ open, user: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{userDialog.user ? 'Edit User' : 'Create User'}</DialogTitle>
            <DialogDescription>
              {userDialog.user ? 'Update user details' : 'Add a new user to the system'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Username *</label>
              <Input
                value={newUser.username}
                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                placeholder="johndoe"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Email *</label>
              <Input
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                placeholder="john@example.com"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Role *</label>
              <select
                className="w-full border border-slate-300 rounded-md p-2"
                value={newUser.role_id}
                onChange={(e) => setNewUser({ ...newUser, role_id: e.target.value })}
              >
                <option value="">Select role...</option>
                {roles.map(role => (
                  <option key={role.id} value={role.id}>{role.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_active"
                checked={newUser.is_active}
                onChange={(e) => setNewUser({ ...newUser, is_active: e.target.checked })}
              />
              <label htmlFor="is_active" className="text-sm">Active</label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setUserDialog({ open: false, user: null })}>
              Cancel
            </Button>
            <Button onClick={handleSaveUser}>
              {userDialog.user ? 'Update' : 'Create'} User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Role Dialog */}
      <Dialog open={roleDialog.open} onOpenChange={(open) => setRoleDialog({ open, role: null })}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{roleDialog.role ? 'Edit Role' : 'Create Custom Role'}</DialogTitle>
            <DialogDescription>
              Define permissions for each module
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Role Name *</label>
              <Input
                value={newRole.name}
                onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                placeholder="Custom Role"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Description</label>
              <Input
                value={newRole.description}
                onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                placeholder="Role description"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Permissions</label>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="px-4 py-2 text-left font-semibold">Module</th>
                      <th className="px-4 py-2 text-center font-semibold">View</th>
                      <th className="px-4 py-2 text-center font-semibold">Create</th>
                      <th className="px-4 py-2 text-center font-semibold">Edit</th>
                      <th className="px-4 py-2 text-center font-semibold">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {MODULES.map(module => (
                      <tr key={module.key} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-medium">{module.label}</td>
                        {ACTIONS.map(action => (
                          <td key={action} className="px-4 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={newRole.permissions[module.key]?.[action] || false}
                              onChange={(e) => updatePermission(module.key, action, e.target.checked)}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRoleDialog({ open: false, role: null })}>
              Cancel
            </Button>
            <Button onClick={handleSaveRole}>
              {roleDialog.role ? 'Update' : 'Create'} Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialog.open} onOpenChange={(open) => setDeleteDialog({ open, type: '', id: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteDialog.type}?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the {deleteDialog.type}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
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

export default UserManagement;
