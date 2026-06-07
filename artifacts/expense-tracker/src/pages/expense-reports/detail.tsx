import { useRoute, useLocation } from "wouter";
import {
  useGetExpenseReport, useSubmitExpenseReport, useApproveExpenseReport,
  useRejectExpenseReport, useReimburseExpenseReport, useUpdateReceipt,
  getGetExpenseReportQueryKey, getListExpenseReportsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ArrowLeft, CheckCircle2, XCircle, Send, CreditCard } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  approved: "default", reimbursed: "default", submitted: "secondary",
  rejected: "destructive", draft: "outline",
};
const COLORS = ["#1e3a5f", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd"];

export default function ExpenseReportDetail() {
  const [, params] = useRoute("/expense-reports/:id");
  const [, navigate] = useLocation();
  const id = parseInt(params?.id ?? "0");
  const queryClient = useQueryClient();
  const { role } = useCurrentUser();
  const [rejectComment, setRejectComment] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);

  const { data: report, isLoading } = useGetExpenseReport(id, {
    query: { queryKey: getGetExpenseReportQueryKey(id), enabled: !!id },
  });

  const submitMutation = useSubmitExpenseReport();
  const approveMutation = useApproveExpenseReport();
  const rejectMutation = useRejectExpenseReport();
  const reimburseMutation = useReimburseExpenseReport();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetExpenseReportQueryKey(id) });
    queryClient.invalidateQueries({ queryKey: getListExpenseReportsQueryKey() });
  };

  const canApprove = ["approver", "accounting", "administrator"].includes(role);
  const canReimburse = ["accounting", "administrator"].includes(role);

  if (isLoading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (!report) return <div className="p-8 text-slate-500">Report not found.</div>;

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto w-full space-y-6">
      <button onClick={() => navigate("/expense-reports")} className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to Expense Reports
      </button>

      <div className="flex flex-col sm:flex-row sm:items-start gap-4 justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{report.name}</h1>
          <p className="text-slate-500 mt-1">{report.period ?? "No period specified"}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-3xl font-bold text-slate-900">{report.totalAmount.toFixed(2)} <span className="text-base font-normal text-slate-500">{report.currency}</span></div>
            <div className="text-sm text-slate-500">{report.receiptCount} receipts</div>
          </div>
          <Badge variant={STATUS_VARIANT[report.status] ?? "outline"} className="text-sm px-3 py-1 capitalize">{report.status}</Badge>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        {report.status === "draft" && (
          <Button onClick={() => submitMutation.mutate({ id }, { onSuccess: () => { invalidate(); toast({ title: "Report submitted" }); }, onError: () => toast({ title: "Failed", variant: "destructive" }) })} disabled={submitMutation.isPending}>
            <Send className="mr-2 h-4 w-4" /> {submitMutation.isPending ? "Submitting..." : "Submit for Approval"}
          </Button>
        )}
        {canApprove && report.status === "submitted" && !showRejectForm && (
          <>
            <Button onClick={() => approveMutation.mutate({ id, data: {} }, { onSuccess: () => { invalidate(); toast({ title: "Report approved" }); }, onError: () => toast({ title: "Failed", variant: "destructive" }) })} disabled={approveMutation.isPending}>
              <CheckCircle2 className="mr-2 h-4 w-4" /> {approveMutation.isPending ? "Approving..." : "Approve"}
            </Button>
            <Button variant="destructive" onClick={() => setShowRejectForm(true)}>
              <XCircle className="mr-2 h-4 w-4" /> Reject
            </Button>
          </>
        )}
        {canReimburse && report.status === "approved" && (
          <Button onClick={() => reimburseMutation.mutate({ id }, { onSuccess: () => { invalidate(); toast({ title: "Marked as reimbursed" }); }, onError: () => toast({ title: "Failed", variant: "destructive" }) })} disabled={reimburseMutation.isPending}>
            <CreditCard className="mr-2 h-4 w-4" /> {reimburseMutation.isPending ? "Processing..." : "Mark Reimbursed"}
          </Button>
        )}
      </div>

      {showRejectForm && (
        <Card className="border-red-200 bg-red-50/50">
          <CardContent className="p-4 space-y-3">
            <p className="text-sm font-medium text-slate-700">Rejection reason</p>
            <textarea className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white" rows={3}
              placeholder="Provide a reason for rejection" value={rejectComment} onChange={e => setRejectComment(e.target.value)} />
            <div className="flex gap-3">
              <Button variant="destructive" size="sm" onClick={() => rejectMutation.mutate({ id, data: { comment: rejectComment } }, { onSuccess: () => { invalidate(); toast({ title: "Report rejected" }); setShowRejectForm(false); }, onError: () => toast({ title: "Failed", variant: "destructive" }) })} disabled={!rejectComment || rejectMutation.isPending}>
                {rejectMutation.isPending ? "Rejecting..." : "Confirm Rejection"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowRejectForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {report.rejectionReason && (
        <Card className="border-red-200 bg-red-50/30">
          <CardContent className="p-4">
            <p className="text-sm font-semibold text-red-700 mb-1">Rejection Reason</p>
            <p className="text-sm text-red-600">{report.rejectionReason}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        {/* Report info */}
        <Card className="md:col-span-2">
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-sm">
            <div><p className="text-slate-500 font-medium">Cost Center</p><p className="font-semibold mt-1">{report.costCenterName ?? "—"}</p></div>
            <div><p className="text-slate-500 font-medium">Project</p><p className="font-semibold mt-1">{report.projectName ?? "—"}</p></div>
            <div><p className="text-slate-500 font-medium">Created</p><p className="font-semibold mt-1">{format(new Date(report.createdAt), "MMM d, yyyy")}</p></div>
            {report.submittedAt && <div><p className="text-slate-500 font-medium">Submitted</p><p className="font-semibold mt-1">{format(new Date(report.submittedAt), "MMM d, yyyy")}</p></div>}
            {report.approvedAt && <div><p className="text-slate-500 font-medium">Approved</p><p className="font-semibold mt-1">{format(new Date(report.approvedAt), "MMM d, yyyy")}</p></div>}
            {report.reimbursedAt && <div><p className="text-slate-500 font-medium">Reimbursed</p><p className="font-semibold mt-1">{format(new Date(report.reimbursedAt), "MMM d, yyyy")}</p></div>}
          </CardContent>
        </Card>

        {/* Category breakdown */}
        {report.categoryBreakdown && report.categoryBreakdown.length > 0 && (
          <Card>
            <CardHeader><CardTitle>By Category</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={report.categoryBreakdown} dataKey="amount" nameKey="category" cx="50%" cy="50%" outerRadius={60} innerRadius={30}>
                    {report.categoryBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`€${v.toFixed(2)}`, "Amount"]} contentStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1 mt-2">
                {report.categoryBreakdown.map((cat, i) => (
                  <div key={cat.category} className="flex items-center gap-2 text-xs">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    <span className="flex-1 text-slate-600 truncate">{cat.category}</span>
                    <span className="font-medium text-slate-800">€{cat.amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Receipts */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Receipts ({report.receipts?.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 bg-slate-50/50">
              <th className="text-left p-4 text-slate-500 font-medium">Date</th>
              <th className="text-left p-4 text-slate-500 font-medium">Vendor</th>
              <th className="text-left p-4 text-slate-500 font-medium">Category</th>
              <th className="text-right p-4 text-slate-500 font-medium">Amount</th>
              <th className="text-left p-4 text-slate-500 font-medium">Status</th>
            </tr></thead>
            <tbody>
              {!report.receipts?.length ? (
                <tr><td colSpan={5} className="text-center py-8 text-slate-400">No receipts attached. Upload receipts and assign them to this report.</td></tr>
              ) : report.receipts.map(r => (
                <tr key={r.id} className="border-b border-slate-50">
                  <td className="p-4 text-slate-600">{r.receiptDate ? format(new Date(r.receiptDate), "MMM d, yyyy") : "—"}</td>
                  <td className="p-4 font-medium">{r.vendor ?? "—"}</td>
                  <td className="p-4 text-slate-500">{r.category ?? "—"}</td>
                  <td className="p-4 text-right font-semibold">
                    {r.grossAmount != null ? `${r.grossAmount.toFixed(2)} ${r.currency}` : "—"}
                    {r.policyViolation && <p className="text-xs text-amber-600 font-normal">{r.policyViolation}</p>}
                  </td>
                  <td className="p-4">
                    <Badge variant={r.status === "verified" ? "default" : r.status === "rejected" ? "destructive" : "secondary"} className="text-xs capitalize">{r.status}</Badge>
                    {r.isDuplicate && <p className="text-xs text-amber-600 mt-0.5">Possible duplicate</p>}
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
