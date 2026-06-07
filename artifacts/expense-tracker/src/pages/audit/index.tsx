import { useState } from "react";
import { useGetAuditTrail, getGetAuditTrailQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Search } from "lucide-react";

const ENTITY_TYPES = ["", "receipt", "expense_report", "travel_request", "user"];

export default function Audit() {
  const [entityType, setEntityType] = useState("");
  const [search, setSearch] = useState("");

  const { data: entries, isLoading } = useGetAuditTrail(
    entityType ? { entityType, limit: 100 } : { limit: 100 },
    { query: { queryKey: getGetAuditTrailQueryKey({ entityType: entityType || undefined, limit: 100 }) } }
  );

  const filtered = entries?.filter(e => {
    if (!search) return true;
    return (
      e.entityType.includes(search.toLowerCase()) ||
      e.action.includes(search.toLowerCase()) ||
      (e.userName ?? "").toLowerCase().includes(search.toLowerCase())
    );
  });

  const ACTION_COLORS: Record<string, string> = {
    create: "bg-emerald-100 text-emerald-700",
    update: "bg-blue-100 text-blue-700",
    delete: "bg-red-100 text-red-700",
    submit: "bg-amber-100 text-amber-700",
    approve: "bg-green-100 text-green-700",
    reject: "bg-red-100 text-red-700",
    reimburse: "bg-purple-100 text-purple-700",
  };

  const SelectClass = "border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white";

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Audit Trail</h1>
        <p className="text-slate-500 mt-1">Complete log of all system changes for compliance and review.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            placeholder="Search by user or action..."
            className="w-full bg-slate-50 border border-slate-200 rounded-md pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className={SelectClass} value={entityType} onChange={e => setEntityType(e.target.value)}>
          <option value="">All entity types</option>
          {ENTITY_TYPES.filter(Boolean).map(t => (
            <option key={t} value={t}>{t.replace("_", " ")}</option>
          ))}
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="text-left p-4 text-slate-500 font-medium">Timestamp</th>
                <th className="text-left p-4 text-slate-500 font-medium">User</th>
                <th className="text-left p-4 text-slate-500 font-medium">Action</th>
                <th className="text-left p-4 text-slate-500 font-medium">Entity</th>
                <th className="text-left p-4 text-slate-500 font-medium">Changes</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={5} className="text-center py-10 text-slate-500">Loading...</td></tr>
              ) : !filtered?.length ? (
                <tr><td colSpan={5} className="text-center py-10 text-slate-400">No audit entries found.</td></tr>
              ) : filtered.map(entry => (
                <tr key={entry.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                  <td className="p-4 text-slate-500 whitespace-nowrap">
                    {format(new Date(entry.timestamp), "MMM d, yyyy HH:mm")}
                  </td>
                  <td className="p-4 font-medium text-slate-800">{entry.userName ?? `User #${entry.userId}`}</td>
                  <td className="p-4">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${ACTION_COLORS[entry.action] ?? "bg-slate-100 text-slate-700"}`}>
                      {entry.action}
                    </span>
                  </td>
                  <td className="p-4 text-slate-600">
                    <span className="font-mono text-xs">{entry.entityType}</span>
                    <span className="text-slate-400 ml-1">#{entry.entityId}</span>
                  </td>
                  <td className="p-4 max-w-xs">
                    {entry.newValue && (
                      <pre className="text-xs text-slate-500 bg-slate-50 rounded px-2 py-1 overflow-hidden text-ellipsis whitespace-nowrap max-w-[200px]">
                        {entry.newValue.length > 80 ? entry.newValue.substring(0, 80) + "…" : entry.newValue}
                      </pre>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
