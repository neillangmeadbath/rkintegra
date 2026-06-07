import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useListUsers, useUpdateUser, useListCostCenters, useCreateCostCenter,
  useListProjects, useCreateProject, useListVendors, useCreateVendor,
  getListUsersQueryKey, getListCostCentersQueryKey, getListProjectsQueryKey, getListVendorsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { Plus } from "lucide-react";

const ROLES = ["traveler", "approver", "accounting", "administrator", "management", "auditor"];
const STATUSES = ["active", "inactive", "pending"];
const InputClass = "w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white";

export default function Admin() {
  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Admin Panel</h1>
        <p className="text-slate-500 mt-1">Manage users, cost centers, projects, and vendors.</p>
      </div>
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="cost-centers">Cost Centers</TabsTrigger>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
        </TabsList>
        <TabsContent value="users" className="mt-6"><UsersTab /></TabsContent>
        <TabsContent value="cost-centers" className="mt-6"><CostCentersTab /></TabsContent>
        <TabsContent value="projects" className="mt-6"><ProjectsTab /></TabsContent>
        <TabsContent value="vendors" className="mt-6"><VendorsTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function UsersTab() {
  const queryClient = useQueryClient();
  const { data: users, isLoading } = useListUsers();
  const updateUser = useUpdateUser();
  const [editing, setEditing] = useState<number | null>(null);
  const [editData, setEditData] = useState<{ role: string; status: string }>({ role: "", status: "" });

  const startEdit = (u: { id: number; role: string; status: string }) => {
    setEditing(u.id);
    setEditData({ role: u.role, status: u.status });
  };

  const saveEdit = (id: number) => {
    updateUser.mutate({ id, data: editData as Parameters<typeof updateUser.mutate>[0]["data"] }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
        toast({ title: "User updated" });
        setEditing(null);
      },
      onError: () => toast({ title: "Failed to update user", variant: "destructive" }),
    });
  };

  return (
    <Card>
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/50">
              <th className="text-left p-4 text-slate-500 font-medium">User</th>
              <th className="text-left p-4 text-slate-500 font-medium">Department</th>
              <th className="text-left p-4 text-slate-500 font-medium">Role</th>
              <th className="text-left p-4 text-slate-500 font-medium">Status</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} className="text-center py-10 text-slate-500">Loading...</td></tr>
            ) : !users?.length ? (
              <tr><td colSpan={5} className="text-center py-10 text-slate-500">No users found.</td></tr>
            ) : users.map(u => (
              <tr key={u.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                <td className="p-4">
                  <p className="font-medium text-slate-900">{u.firstName} {u.lastName}</p>
                  <p className="text-xs text-slate-500">{u.email}</p>
                </td>
                <td className="p-4 text-slate-600">{u.department ?? "—"}</td>
                <td className="p-4">
                  {editing === u.id ? (
                    <select className="border border-slate-200 rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      value={editData.role} onChange={e => setEditData(d => ({ ...d, role: e.target.value }))}>
                      {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  ) : (
                    <Badge variant="outline" className="text-xs capitalize">{u.role}</Badge>
                  )}
                </td>
                <td className="p-4">
                  {editing === u.id ? (
                    <select className="border border-slate-200 rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      value={editData.status} onChange={e => setEditData(d => ({ ...d, status: e.target.value }))}>
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  ) : (
                    <Badge variant={u.status === "active" ? "default" : u.status === "pending" ? "secondary" : "destructive"} className="text-xs capitalize">{u.status}</Badge>
                  )}
                </td>
                <td className="p-4 text-right">
                  {editing === u.id ? (
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" onClick={() => saveEdit(u.id)} disabled={updateUser.isPending}>Save</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => startEdit(u)}>Edit</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function CostCentersTab() {
  const queryClient = useQueryClient();
  const { data: costCenters } = useListCostCenters();
  const createMutation = useCreateCostCenter();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", description: "" });

  const handleCreate = () => {
    if (!form.code || !form.name) return;
    createMutation.mutate({ data: form }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCostCentersQueryKey() });
        toast({ title: "Cost center created" });
        setForm({ code: "", name: "", description: "" });
        setShowForm(false);
      },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowForm(v => !v)}><Plus className="mr-1 h-4 w-4" /> Add Cost Center</Button>
      </div>
      {showForm && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-xs font-medium text-slate-600 mb-1">Code</label><input className={InputClass} placeholder="e.g. FIN-007" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} /></div>
              <div><label className="block text-xs font-medium text-slate-600 mb-1">Name</label><input className={InputClass} placeholder="e.g. Finance" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            </div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Description (optional)</label><input className={InputClass} placeholder="Brief description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
            <div className="flex gap-2"><Button size="sm" onClick={handleCreate} disabled={!form.code || !form.name || createMutation.isPending}>Create</Button><Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button></div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 bg-slate-50/50"><th className="text-left p-4 text-slate-500 font-medium">Code</th><th className="text-left p-4 text-slate-500 font-medium">Name</th><th className="text-left p-4 text-slate-500 font-medium">Description</th></tr></thead>
            <tbody>
              {!costCenters?.length ? <tr><td colSpan={3} className="text-center py-8 text-slate-400">No cost centers yet.</td></tr> : costCenters.map(cc => (
                <tr key={cc.id} className="border-b border-slate-50">
                  <td className="p-4 font-mono text-xs text-slate-700 font-semibold">{cc.code}</td>
                  <td className="p-4 font-medium">{cc.name}</td>
                  <td className="p-4 text-slate-500">{cc.description ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function ProjectsTab() {
  const queryClient = useQueryClient();
  const { data: projects } = useListProjects();
  const { data: costCenters } = useListCostCenters();
  const createMutation = useCreateProject();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", costCenterId: "" });

  const handleCreate = () => {
    if (!form.code || !form.name) return;
    createMutation.mutate({ data: { code: form.code, name: form.name, costCenterId: form.costCenterId ? parseInt(form.costCenterId) : null } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        toast({ title: "Project created" });
        setForm({ code: "", name: "", costCenterId: "" });
        setShowForm(false);
      },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowForm(v => !v)}><Plus className="mr-1 h-4 w-4" /> Add Project</Button>
      </div>
      {showForm && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-xs font-medium text-slate-600 mb-1">Code</label><input className={InputClass} placeholder="e.g. PRJ-2024" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} /></div>
              <div><label className="block text-xs font-medium text-slate-600 mb-1">Name</label><input className={InputClass} placeholder="Project name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Cost Center</label>
              <select className={InputClass} value={form.costCenterId} onChange={e => setForm(f => ({ ...f, costCenterId: e.target.value }))}>
                <option value="">None</option>
                {costCenters?.map(cc => <option key={cc.id} value={cc.id}>{cc.code} – {cc.name}</option>)}
              </select>
            </div>
            <div className="flex gap-2"><Button size="sm" onClick={handleCreate} disabled={!form.code || !form.name || createMutation.isPending}>Create</Button><Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button></div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 bg-slate-50/50"><th className="text-left p-4 text-slate-500 font-medium">Code</th><th className="text-left p-4 text-slate-500 font-medium">Name</th><th className="text-left p-4 text-slate-500 font-medium">Cost Center</th><th className="text-left p-4 text-slate-500 font-medium">Status</th></tr></thead>
            <tbody>
              {!projects?.length ? <tr><td colSpan={4} className="text-center py-8 text-slate-400">No projects yet.</td></tr> : projects.map(p => (
                <tr key={p.id} className="border-b border-slate-50">
                  <td className="p-4 font-mono text-xs font-semibold text-slate-700">{p.code}</td>
                  <td className="p-4 font-medium">{p.name}</td>
                  <td className="p-4 text-slate-500">{p.costCenterName ?? "—"}</td>
                  <td className="p-4"><Badge variant={p.active ? "default" : "secondary"} className="text-xs">{p.active ? "Active" : "Inactive"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function VendorsTab() {
  const queryClient = useQueryClient();
  const { data: vendors } = useListVendors();
  const createMutation = useCreateVendor();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", defaultCategory: "", defaultTaxRate: "" });
  const CATEGORIES = ["Hotel", "Flights", "Train", "Car Rental", "Taxi / Rideshare", "Meals", "Entertainment", "Office Supplies", "Telecommunications", "Conference / Event", "Other"];

  const handleCreate = () => {
    if (!form.name) return;
    createMutation.mutate({ data: { name: form.name, defaultCategory: form.defaultCategory || undefined, defaultTaxRate: form.defaultTaxRate ? parseFloat(form.defaultTaxRate) : undefined } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListVendorsQueryKey() });
        toast({ title: "Vendor created" });
        setForm({ name: "", defaultCategory: "", defaultTaxRate: "" });
        setShowForm(false);
      },
      onError: () => toast({ title: "Failed", variant: "destructive" }),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowForm(v => !v)}><Plus className="mr-1 h-4 w-4" /> Add Vendor</Button>
      </div>
      {showForm && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-3 sm:col-span-1"><label className="block text-xs font-medium text-slate-600 mb-1">Vendor Name</label><input className={InputClass} placeholder="e.g. Marriott" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
              <div><label className="block text-xs font-medium text-slate-600 mb-1">Default Category</label><select className={InputClass} value={form.defaultCategory} onChange={e => setForm(f => ({ ...f, defaultCategory: e.target.value }))}><option value="">None</option>{CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
              <div><label className="block text-xs font-medium text-slate-600 mb-1">VAT Rate %</label><input type="number" step="0.1" className={InputClass} placeholder="e.g. 19" value={form.defaultTaxRate} onChange={e => setForm(f => ({ ...f, defaultTaxRate: e.target.value }))} /></div>
            </div>
            <div className="flex gap-2"><Button size="sm" onClick={handleCreate} disabled={!form.name || createMutation.isPending}>Create</Button><Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button></div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 bg-slate-50/50"><th className="text-left p-4 text-slate-500 font-medium">Name</th><th className="text-left p-4 text-slate-500 font-medium">Category</th><th className="text-left p-4 text-slate-500 font-medium">VAT</th><th className="text-left p-4 text-slate-500 font-medium">Type</th></tr></thead>
            <tbody>
              {!vendors?.length ? <tr><td colSpan={4} className="text-center py-8 text-slate-400">No vendors yet.</td></tr> : vendors.map(v => (
                <tr key={v.id} className="border-b border-slate-50">
                  <td className="p-4 font-medium">{v.name}</td>
                  <td className="p-4 text-slate-500">{v.defaultCategory ?? "—"}</td>
                  <td className="p-4 text-slate-500">{v.defaultTaxRate != null ? `${v.defaultTaxRate}%` : "—"}</td>
                  <td className="p-4"><Badge variant={v.isPreset ? "default" : "outline"} className="text-xs">{v.isPreset ? "Preset" : "Custom"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
