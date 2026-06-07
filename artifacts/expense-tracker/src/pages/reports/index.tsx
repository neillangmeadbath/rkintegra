import { useState } from "react";
import { useGetReportByCategory, useGetReportByCostCenter, useGetMonthlyTrend } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";

const COLORS = ["#1e3a5f", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe", "#e0f2fe"];

const fmt = (v: number) => `€${v.toFixed(0)}`;

export default function Reports() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const { data: byCategory } = useGetReportByCategory(
    from || to ? { from: from || undefined, to: to || undefined } : {}
  );
  const { data: byCostCenter } = useGetReportByCostCenter(
    from || to ? { from: from || undefined, to: to || undefined } : {}
  );
  const { data: monthlyTrend } = useGetMonthlyTrend();

  const InputClass = "border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white";

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto w-full space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Reports & Analytics</h1>
          <p className="text-slate-500 mt-1">Analyze spending patterns across your organization.</p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-500">From</span>
          <input type="date" className={InputClass} value={from} onChange={e => setFrom(e.target.value)} />
          <span className="text-slate-500">to</span>
          <input type="date" className={InputClass} value={to} onChange={e => setTo(e.target.value)} />
        </div>
      </div>

      {/* Monthly Trend */}
      <Card>
        <CardHeader>
          <CardTitle>Monthly Spend Trend</CardTitle>
          <CardDescription>Approved and reimbursed expenses over the last 12 months.</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={monthlyTrend ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#94a3b8" }} tickLine={false} />
              <YAxis tickFormatter={fmt} tick={{ fontSize: 12, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v: number) => [`€${v.toFixed(2)}`, "Amount"]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Line type="monotone" dataKey="totalAmount" stroke="#1e3a5f" strokeWidth={2.5} dot={{ r: 4, fill: "#1e3a5f" }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        {/* By Category */}
        <Card>
          <CardHeader>
            <CardTitle>By Category</CardTitle>
            <CardDescription>Spending distribution across expense categories.</CardDescription>
          </CardHeader>
          <CardContent>
            {byCategory && byCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={byCategory} dataKey="amount" nameKey="category" cx="50%" cy="50%" outerRadius={90} label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {byCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`€${v.toFixed(2)}`, "Amount"]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[260px] flex items-center justify-center text-slate-400 text-sm">No data for selected period.</div>
            )}
          </CardContent>
        </Card>

        {/* By Cost Center */}
        <Card>
          <CardHeader>
            <CardTitle>By Cost Center</CardTitle>
            <CardDescription>Total expenses charged per cost center.</CardDescription>
          </CardHeader>
          <CardContent>
            {byCostCenter && byCostCenter.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={byCostCenter} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11, fill: "#94a3b8" }} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="costCenterName" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} width={120} />
                  <Tooltip formatter={(v: number) => [`€${v.toFixed(2)}`, "Amount"]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="amount" fill="#1e3a5f" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[260px] flex items-center justify-center text-slate-400 text-sm">No data for selected period.</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Category table */}
      {byCategory && byCategory.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Category Summary</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="text-left py-2 font-medium">Category</th>
                  <th className="text-right py-2 font-medium">Receipts</th>
                  <th className="text-right py-2 font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {byCategory.map(cat => (
                  <tr key={cat.category} className="border-b border-slate-50">
                    <td className="py-2 font-medium">{cat.category}</td>
                    <td className="py-2 text-right text-slate-600">{cat.count}</td>
                    <td className="py-2 text-right font-semibold">€{cat.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
