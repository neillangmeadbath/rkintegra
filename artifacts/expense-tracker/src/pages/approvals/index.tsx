import {
  useGetPendingApprovals,
  useApproveExpenseReport,
  useRejectExpenseReport,
  useApproveTravelRequest,
  useRejectTravelRequest,
  getGetPendingApprovalsQueryKey,
  getListExpenseReportsQueryKey,
  getListTravelRequestsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, AlertTriangle, Clock } from "lucide-react";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";
import { useState } from "react";

const TYPE_LABEL: Record<string, string> = {
  expense_report: "Expense Report",
  travel_request: "Travel Request",
};

export default function Approvals() {
  const queryClient = useQueryClient();
  const { data: pending, isLoading } = useGetPendingApprovals();
  const approveReport = useApproveExpenseReport();
  const rejectReport = useRejectExpenseReport();
  const approveTravelReq = useApproveTravelRequest();
  const rejectTravelReq = useRejectTravelRequest();
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectComment, setRejectComment] = useState("");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetPendingApprovalsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListExpenseReportsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListTravelRequestsQueryKey() });
  };

  const handleApprove = (item: typeof pending extends (infer T)[] | undefined ? T : never) => {
    if (!item) return;
    if (item.type === "expense_report") {
      approveReport.mutate({ id: item.id, data: {} }, {
        onSuccess: () => { invalidate(); toast({ title: "Report approved" }); },
        onError: () => toast({ title: "Failed", variant: "destructive" }),
      });
    } else {
      approveTravelReq.mutate({ id: item.id, data: {} }, {
        onSuccess: () => { invalidate(); toast({ title: "Request approved" }); },
        onError: () => toast({ title: "Failed", variant: "destructive" }),
      });
    }
  };

  const handleReject = (item: typeof pending extends (infer T)[] | undefined ? T : never) => {
    if (!item || !rejectComment) return;
    if (item.type === "expense_report") {
      rejectReport.mutate({ id: item.id, data: { comment: rejectComment } }, {
        onSuccess: () => { invalidate(); toast({ title: "Report rejected" }); setRejectingId(null); setRejectComment(""); },
        onError: () => toast({ title: "Failed", variant: "destructive" }),
      });
    } else {
      rejectTravelReq.mutate({ id: item.id, data: { comment: rejectComment } }, {
        onSuccess: () => { invalidate(); toast({ title: "Request rejected" }); setRejectingId(null); setRejectComment(""); },
        onError: () => toast({ title: "Failed", variant: "destructive" }),
      });
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Approval Queue</h1>
        <p className="text-slate-500 mt-1">Review and action pending expense reports and travel requests.</p>
      </div>

      {isLoading ? (
        <p className="text-slate-500">Loading...</p>
      ) : !pending?.length ? (
        <Card>
          <CardContent className="py-16 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto mb-4" />
            <p className="text-lg font-medium text-slate-700">All caught up!</p>
            <p className="text-sm text-slate-500 mt-1">No items pending your approval.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {pending.map(item => (
            <Card key={`${item.type}-${item.id}`} className={item.hasViolations ? "border-amber-200" : ""}>
              <CardContent className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">{TYPE_LABEL[item.type]}</Badge>
                      {(item.daysWaiting ?? 0) > 3 && (
                        <Badge variant="secondary" className="text-xs gap-1">
                          <Clock className="h-3 w-3" />
                          {item.daysWaiting ?? 0}d waiting
                        </Badge>
                      )}
                      {item.hasViolations && (
                        <Badge variant="destructive" className="text-xs gap-1">
                          <AlertTriangle className="h-3 w-3" /> Policy violation
                        </Badge>
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="text-sm text-slate-500">
                        Submitted by <span className="font-medium text-slate-700">{item.submittedBy}</span>
                        {" · "}{format(new Date(item.submittedAt), "MMM d, yyyy")}
                      </p>
                    </div>
                    <p className="text-2xl font-bold text-slate-900">
                      {item.amount.toFixed(2)} <span className="text-base font-normal text-slate-500">{item.currency}</span>
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 min-w-[180px]">
                    {rejectingId === item.id ? (
                      <div className="space-y-2">
                        <textarea
                          className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary"
                          rows={2}
                          placeholder="Reason for rejection"
                          value={rejectComment}
                          onChange={e => setRejectComment(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" variant="destructive" onClick={() => handleReject(item)} disabled={!rejectComment}>Confirm</Button>
                          <Button size="sm" variant="outline" onClick={() => { setRejectingId(null); setRejectComment(""); }}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <Button size="sm" onClick={() => handleApprove(item)}>
                          <CheckCircle2 className="mr-1 h-4 w-4" /> Approve
                        </Button>
                        <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                          onClick={() => { setRejectingId(item.id); setRejectComment(""); }}>
                          <XCircle className="mr-1 h-4 w-4" /> Reject
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
