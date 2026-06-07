import { useGetDashboardSummary, useGetRecentActivity, useGetPendingApprovals } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Receipt, FileText, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { format } from "date-fns";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary();
  const { data: activity, isLoading: isLoadingActivity } = useGetRecentActivity();
  const { data: pending, isLoading: isLoadingPending } = useGetPendingApprovals();

  if (isLoadingSummary) {
    return <div className="p-8">Loading dashboard...</div>;
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
        <p className="text-slate-500 mt-2">Welcome back. Here's what's happening with your expenses.</p>
      </div>

      {summary && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.pendingApprovals}</div>
              <p className="text-xs text-slate-500 mt-1">Awaiting manager review</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Draft Reports</CardTitle>
              <FileText className="h-4 w-4 text-slate-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{summary.reportsByStatus?.draft || 0}</div>
              <p className="text-xs text-slate-500 mt-1">Not yet submitted</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">This Month Spend</CardTitle>
              <Receipt className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${summary.thisMonthSpend?.toFixed(2) || "0.00"}</div>
              <p className="text-xs text-slate-500 mt-1">
                Last month: ${summary.lastMonthSpend?.toFixed(2) || "0.00"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Reimbursed</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${summary.totalReimbursed?.toFixed(2) || "0.00"}</div>
              <p className="text-xs text-slate-500 mt-1">Year to date</p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Your latest actions and updates</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingActivity ? (
              <p className="text-sm text-slate-500">Loading activity...</p>
            ) : activity && activity.length > 0 ? (
              <div className="space-y-4">
                {activity.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-center gap-4">
                    <div className="bg-slate-100 p-2 rounded-full">
                      <FileText className="h-4 w-4 text-slate-600" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium leading-none">{item.title}</p>
                      <p className="text-xs text-slate-500">
                        {format(new Date(item.timestamp), "MMM d, yyyy h:mm a")}
                      </p>
                    </div>
                    {item.amount && (
                      <div className="font-medium text-sm">
                        ${item.amount.toFixed(2)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No recent activity.</p>
            )}
          </CardContent>
        </Card>
        
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Action Required</CardTitle>
            <CardDescription>Items needing your attention</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingPending ? (
              <p className="text-sm text-slate-500">Loading pending items...</p>
            ) : pending && pending.length > 0 ? (
              <div className="space-y-4">
                {pending.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-center gap-4 p-3 rounded-lg border border-slate-100 bg-slate-50">
                    <div className="bg-amber-100 p-2 rounded-full">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-medium leading-none">{item.title}</p>
                      <p className="text-xs text-slate-500">
                        Submitted by {item.submittedBy} • {item.daysWaiting} days ago
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 border border-dashed rounded-lg p-6 text-center border-slate-200">
                You're all caught up! No pending approvals.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
