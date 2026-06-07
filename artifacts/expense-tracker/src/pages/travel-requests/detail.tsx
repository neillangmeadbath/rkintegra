import { useRoute, useLocation } from "wouter";
import {
  useGetTravelRequest,
  useApproveTravelRequest,
  useRejectTravelRequest,
  getListTravelRequestsQueryKey,
  getGetTravelRequestQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useState } from "react";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  approved: "default",
  submitted: "secondary",
  rejected: "destructive",
  draft: "outline",
};

export default function TravelRequestDetail() {
  const [, params] = useRoute("/travel-requests/:id");
  const [, navigate] = useLocation();
  const id = parseInt(params?.id ?? "0");
  const queryClient = useQueryClient();
  const { role } = useCurrentUser();
  const [rejectComment, setRejectComment] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);

  const { data: request, isLoading } = useGetTravelRequest(id, {
    query: { queryKey: getGetTravelRequestQueryKey(id), enabled: !!id },
  });
  const approveMutation = useApproveTravelRequest();
  const rejectMutation = useRejectTravelRequest();

  const canApprove = ["approver", "accounting", "administrator"].includes(role);

  const handleApprove = () => {
    approveMutation.mutate({ id, data: {} }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTravelRequestsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTravelRequestQueryKey(id) });
        toast({ title: "Request approved" });
      },
      onError: () => toast({ title: "Failed to approve", variant: "destructive" }),
    });
  };

  const handleReject = () => {
    rejectMutation.mutate({ id, data: { comment: rejectComment } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTravelRequestsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTravelRequestQueryKey(id) });
        toast({ title: "Request rejected" });
        setShowRejectForm(false);
      },
      onError: () => toast({ title: "Failed to reject", variant: "destructive" }),
    });
  };

  if (isLoading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (!request) return <div className="p-8 text-slate-500">Request not found.</div>;

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto w-full space-y-6">
      <button onClick={() => navigate("/travel-requests")} className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to Travel Requests
      </button>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{request.purpose}</h1>
          <p className="text-slate-500 mt-1">{request.destination}</p>
        </div>
        <Badge variant={STATUS_VARIANT[request.status] ?? "outline"} className="text-sm px-3 py-1">
          {request.status}
        </Badge>
      </div>

      <Card>
        <CardHeader><CardTitle>Trip Details</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-slate-500 font-medium">Destination</p>
            <p className="text-slate-900 font-semibold mt-1">{request.destination}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Dates</p>
            <p className="text-slate-900 font-semibold mt-1">
              {format(new Date(request.startDate), "MMM d")} – {format(new Date(request.endDate), "MMM d, yyyy")}
            </p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Estimated Cost</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {request.estimatedCost.toFixed(2)} <span className="text-base font-medium text-slate-500">{request.currency}</span>
            </p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Cost Center</p>
            <p className="text-slate-900 font-semibold mt-1">{request.costCenterName ?? "—"}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Submitted</p>
            <p className="text-slate-900 font-semibold mt-1">{format(new Date(request.createdAt), "MMM d, yyyy")}</p>
          </div>
          {request.approvedBy && (
            <div>
              <p className="text-slate-500 font-medium">Approved By</p>
              <p className="text-slate-900 font-semibold mt-1">{request.approvedBy}</p>
            </div>
          )}
          {request.rejectionReason && (
            <div className="col-span-2">
              <p className="text-slate-500 font-medium">Rejection Reason</p>
              <p className="text-red-600 font-semibold mt-1">{request.rejectionReason}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {canApprove && request.status === "submitted" && (
        <Card>
          <CardHeader><CardTitle>Approval Actions</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {!showRejectForm ? (
              <div className="flex gap-3">
                <Button onClick={handleApprove} disabled={approveMutation.isPending}>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  {approveMutation.isPending ? "Approving..." : "Approve"}
                </Button>
                <Button variant="destructive" onClick={() => setShowRejectForm(true)}>
                  <XCircle className="mr-2 h-4 w-4" />
                  Reject
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  rows={3}
                  placeholder="Reason for rejection (required)"
                  value={rejectComment}
                  onChange={e => setRejectComment(e.target.value)}
                />
                <div className="flex gap-3">
                  <Button variant="destructive" onClick={handleReject} disabled={!rejectComment || rejectMutation.isPending}>
                    {rejectMutation.isPending ? "Rejecting..." : "Confirm Rejection"}
                  </Button>
                  <Button variant="outline" onClick={() => setShowRejectForm(false)}>Cancel</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
