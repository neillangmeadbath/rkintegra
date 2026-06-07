import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod/v4";
import { useCreateTravelRequest, useListCostCenters, useListProjects, getListTravelRequestsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocation } from "wouter";
import { toast } from "@/hooks/use-toast";

const schema = z.object({
  purpose: z.string().min(3, "Required"),
  destination: z.string().min(2, "Required"),
  startDate: z.string().min(1, "Required"),
  endDate: z.string().min(1, "Required"),
  estimatedCost: z.number({ error: "Must be a number" }).positive("Must be positive"),
  currency: z.string().default("EUR"),
  costCenterId: z.number().optional().nullable(),
  projectId: z.number().optional().nullable(),
});
type FormData = z.infer<typeof schema>;

export default function NewTravelRequest() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: costCenters } = useListCostCenters();
  const { data: projects } = useListProjects();
  const createMutation = useCreateTravelRequest();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema as any),
    defaultValues: { currency: "EUR" },
  });

  const onSubmit = async (data: FormData) => {
    createMutation.mutate({ data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTravelRequestsQueryKey() });
        toast({ title: "Travel request submitted", description: "Awaiting approval." });
        navigate("/travel-requests");
      },
      onError: () => toast({ title: "Failed to submit", variant: "destructive" }),
    });
  };

  const InputClass = "w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white";
  const LabelClass = "block text-sm font-medium text-slate-700 mb-1";
  const ErrorClass = "text-xs text-red-500 mt-1";

  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto w-full">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">New Travel Request</h1>
        <p className="text-slate-500 mt-1">Submit a travel request for manager approval before booking.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Trip Details</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className={LabelClass}>Purpose of Travel</label>
              <input {...register("purpose")} className={InputClass} placeholder="e.g. Client meeting in Frankfurt" />
              {errors.purpose && <p className={ErrorClass}>{errors.purpose.message}</p>}
            </div>
            <div>
              <label className={LabelClass}>Destination</label>
              <input {...register("destination")} className={InputClass} placeholder="e.g. Frankfurt, Germany" />
              {errors.destination && <p className={ErrorClass}>{errors.destination.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={LabelClass}>Start Date</label>
                <input type="date" {...register("startDate")} className={InputClass} />
                {errors.startDate && <p className={ErrorClass}>{errors.startDate.message}</p>}
              </div>
              <div>
                <label className={LabelClass}>End Date</label>
                <input type="date" {...register("endDate")} className={InputClass} />
                {errors.endDate && <p className={ErrorClass}>{errors.endDate.message}</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={LabelClass}>Estimated Cost</label>
                <input type="number" step="0.01" {...register("estimatedCost", { valueAsNumber: true })} className={InputClass} placeholder="0.00" />
                {errors.estimatedCost && <p className={ErrorClass}>{errors.estimatedCost.message}</p>}
              </div>
              <div>
                <label className={LabelClass}>Currency</label>
                <select {...register("currency")} className={InputClass}>
                  <option>EUR</option>
                  <option>USD</option>
                  <option>GBP</option>
                  <option>CHF</option>
                </select>
              </div>
            </div>
            <div>
              <label className={LabelClass}>Cost Center</label>
              <select {...register("costCenterId", { setValueAs: v => v ? parseInt(v) : null })} className={InputClass}>
                <option value="">Select cost center (optional)</option>
                {costCenters?.map(cc => <option key={cc.id} value={cc.id}>{cc.code} – {cc.name}</option>)}
              </select>
            </div>
            <div>
              <label className={LabelClass}>Project</label>
              <select {...register("projectId", { setValueAs: v => v ? parseInt(v) : null })} className={InputClass}>
                <option value="">Select project (optional)</option>
                {projects?.map(p => <option key={p.id} value={p.id}>{p.code} – {p.name}</option>)}
              </select>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={isSubmitting || createMutation.isPending}>
                {createMutation.isPending ? "Submitting..." : "Submit Request"}
              </Button>
              <Button type="button" variant="outline" onClick={() => navigate("/travel-requests")}>Cancel</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
