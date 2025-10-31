import { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, Package, FileText, Cog, TrendingUp, AlertCircle, Play, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import ScheduleUpload from './ScheduleUpload';
import DailyDemandView from './DailyDemandView';
import MrpView from './MrpView';
import ProcurementView from './ProcurementView';
import ProductionView from './ProductionView';
import ProductionExecutionView from './ProductionExecutionView';
import MastersManagement from './MastersManagement';
import InventoryView from './InventoryView';
import VendorShipmentView from './VendorShipmentView';
import GrnView from './GrnView';
import DispatchView from './DispatchView';
import TransactionManagement from './TransactionManagement';
import UserManagement from './UserManagement';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const PlannerDashboard = () => {
  const [kpis, setKpis] = useState({
    total_schedules: 0,
    total_daily_demands: 0,
    total_mrp_requirements: 0,
    total_pos: 0,
    total_production_orders: 0,
    fg_items: 0,
    rm_items: 0,
    sfg_items: 0
  });
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchKpis();
  }, []);

  const fetchKpis = async () => {
    try {
      const response = await axios.get(`${API}/dashboard/kpis`);
      setKpis(response.data);
    } catch (error) {
      console.error('Error fetching KPIs:', error);
    }
  };

  const handleRunMRP = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/mrp/run`);
      toast.success(`MRP completed: ${response.data.requirements_created} requirements created`);
      fetchKpis();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'MRP run failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePOs = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/procurement/generate-pos`);
      toast.success(`PO Generation completed: ${response.data.pos_created} POs created`);
      fetchKpis();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'PO generation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleProductionPlan = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/production/plan`);
      toast.success(`Production Planning completed: ${response.data.production_orders_created} work orders created`);
      fetchKpis();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Production planning failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-[1600px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg flex items-center justify-center">
                <Cog className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Mini-ERP Planner</h1>
                <p className="text-sm text-slate-500">Manufacturing Planning & Control</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                data-testid="run-mrp-btn"
                onClick={handleRunMRP}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Play className="w-4 h-4 mr-2" />
                Run MRP
              </Button>
              <Button
                data-testid="generate-pos-btn"
                onClick={handleGeneratePOs}
                disabled={loading}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <FileText className="w-4 h-4 mr-2" />
                Generate POs
              </Button>
              <Button
                data-testid="production-plan-btn"
                onClick={handleProductionPlan}
                disabled={loading}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Package className="w-4 h-4 mr-2" />
                Plan Production
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1600px] mx-auto px-6 py-8">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card data-testid="kpi-schedules" className="border-l-4 border-l-blue-500 shadow-md hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <CardDescription className="text-sm font-medium text-slate-600">Monthly Schedules</CardDescription>
              <CardTitle className="text-3xl font-bold text-slate-900">{kpis.total_schedules}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-sm text-slate-500">
                <Calendar className="w-4 h-4 mr-2" />
                Uploaded schedules
              </div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-daily-demands" className="border-l-4 border-l-green-500 shadow-md hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <CardDescription className="text-sm font-medium text-slate-600">Daily Demands</CardDescription>
              <CardTitle className="text-3xl font-bold text-slate-900">{kpis.total_daily_demands}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-sm text-slate-500">
                <TrendingUp className="w-4 h-4 mr-2" />
                Active demand lines
              </div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-mrp" className="border-l-4 border-l-orange-500 shadow-md hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <CardDescription className="text-sm font-medium text-slate-600">MRP Requirements</CardDescription>
              <CardTitle className="text-3xl font-bold text-slate-900">{kpis.total_mrp_requirements}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-sm text-slate-500">
                <AlertCircle className="w-4 h-4 mr-2" />
                Material requirements
              </div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-pos" className="border-l-4 border-l-purple-500 shadow-md hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <CardDescription className="text-sm font-medium text-slate-600">Purchase Orders</CardDescription>
              <CardTitle className="text-3xl font-bold text-slate-900">{kpis.total_pos}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-sm text-slate-500">
                <FileText className="w-4 h-4 mr-2" />
                Generated POs
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Secondary KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card data-testid="kpi-wos" className="shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Work Orders</p>
                  <p className="text-2xl font-bold text-slate-900">{kpis.total_production_orders}</p>
                </div>
                <Package className="w-8 h-8 text-purple-500" />
              </div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-fg-items" className="shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">FG Items</p>
                  <p className="text-2xl font-bold text-slate-900">{kpis.fg_items}</p>
                </div>
                <CheckCircle className="w-8 h-8 text-green-500" />
              </div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-sfg-items" className="shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">SFG Items</p>
                  <p className="text-2xl font-bold text-slate-900">{kpis.sfg_items}</p>
                </div>
                <Package className="w-8 h-8 text-orange-500" />
              </div>
            </CardContent>
          </Card>

          <Card data-testid="kpi-rm-items" className="shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">RM Items</p>
                  <p className="text-2xl font-bold text-slate-900">{kpis.rm_items}</p>
                </div>
                <AlertCircle className="w-8 h-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs Section */}
        <Card data-testid="main-tabs-card" className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-xl" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Planning Modules</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="w-full mb-6 h-auto flex-wrap gap-1 justify-start">
                <TabsTrigger data-testid="tab-overview" value="overview" className="text-xs px-3 py-2">Overview</TabsTrigger>
                <TabsTrigger data-testid="tab-schedule" value="schedule" className="text-xs px-3 py-2">Schedule</TabsTrigger>
                <TabsTrigger data-testid="tab-demand" value="demand" className="text-xs px-3 py-2">Demand</TabsTrigger>
                <TabsTrigger data-testid="tab-mrp" value="mrp" className="text-xs px-3 py-2">MRP</TabsTrigger>
                <TabsTrigger data-testid="tab-procurement" value="procurement" className="text-xs px-3 py-2">Procurement</TabsTrigger>
                <TabsTrigger data-testid="tab-shipment" value="shipment" className="text-xs px-3 py-2">Shipment</TabsTrigger>
                <TabsTrigger data-testid="tab-grn" value="grn" className="text-xs px-3 py-2">GRN</TabsTrigger>
                <TabsTrigger data-testid="tab-production" value="production" className="text-xs px-3 py-2">Production</TabsTrigger>
                <TabsTrigger data-testid="tab-dispatch" value="dispatch" className="text-xs px-3 py-2">Dispatch</TabsTrigger>
                <TabsTrigger data-testid="tab-inventory" value="inventory" className="text-xs px-3 py-2">Inventory</TabsTrigger>
                <TabsTrigger data-testid="tab-transactions" value="transactions" className="text-xs px-3 py-2">Transactions</TabsTrigger>
                <TabsTrigger data-testid="tab-users" value="users" className="text-xs px-3 py-2">Users</TabsTrigger>
                <TabsTrigger data-testid="tab-masters" value="masters" className="text-xs px-3 py-2">Masters</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" data-testid="tab-content-overview">
                <div className="space-y-6">
                  <div className="bg-gradient-to-r from-blue-50 to-blue-100 p-6 rounded-lg border border-blue-200">
                    <h3 className="text-lg font-semibold text-slate-900 mb-3">Workflow Overview</h3>
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm">1</div>
                        <div>
                          <p className="font-medium text-slate-800">Upload Monthly Schedule</p>
                          <p className="text-sm text-slate-600">Import customer demand and auto-split to daily based on working calendar</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm">2</div>
                        <div>
                          <p className="font-medium text-slate-800">Run MRP (BOM Explosion)</p>
                          <p className="text-sm text-slate-600">Explode BOMs to calculate material requirements with lead times</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center font-bold text-sm">3</div>
                        <div>
                          <p className="font-medium text-slate-800">Generate Purchase Orders</p>
                          <p className="text-sm text-slate-600">Allocate quantities by vendor SOB% and create POs with correct lead times</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center font-bold text-sm">4</div>
                        <div>
                          <p className="font-medium text-slate-800">Plan Production</p>
                          <p className="text-sm text-slate-600">Create work orders for in-house items with machine and skill assignments</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="schedule" data-testid="tab-content-schedule">
                <ScheduleUpload onUploadSuccess={fetchKpis} />
              </TabsContent>

              <TabsContent value="demand" data-testid="tab-content-demand">
                <DailyDemandView />
              </TabsContent>

              <TabsContent value="mrp" data-testid="tab-content-mrp">
                <MrpView />
              </TabsContent>

              <TabsContent value="procurement" data-testid="tab-content-procurement">
                <ProcurementView />
              </TabsContent>

              <TabsContent value="shipment" data-testid="tab-content-shipment">
                <VendorShipmentView />
              </TabsContent>

              <TabsContent value="grn" data-testid="tab-content-grn">
                <GrnView />
              </TabsContent>

              <TabsContent value="production" data-testid="tab-content-production">
                <ProductionExecutionView />
              </TabsContent>

              <TabsContent value="dispatch" data-testid="tab-content-dispatch">
                <DispatchView />
              </TabsContent>

              <TabsContent value="inventory" data-testid="tab-content-inventory">
                <InventoryView />
              </TabsContent>

              <TabsContent value="transactions" data-testid="tab-content-transactions">
                <TransactionManagement />
              </TabsContent>

              <TabsContent value="users" data-testid="tab-content-users">
                <UserManagement />
              </TabsContent>

              <TabsContent value="masters" data-testid="tab-content-masters">
                <MastersManagement />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default PlannerDashboard;
