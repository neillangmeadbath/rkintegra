import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod/v4";
import { useCreateExpenseReport, useListCostCenters, useListProjects, getListExpenseReportsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocation } from "wouter";
import { toast } from "@/hooks/use-toast";

const schema = z.object({
  name: z.string().min(2, "Name is required"),
  period: z.string().optional(),
  costCenterId: z.number().optional().nullable(),
  projectId: z.number().optional().nullable(),
  currency: z.string().default("EUR"),
});
type FormData = z.infer<typeof schema>;

export default function NewExpenseReport() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: costCenters } = useListCostCenters();
  const { data: projects } = useListProjects();
  const createMutation = useCreateExpenseReport();

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema as any),
    defaultValues: { currency: "EUR" },
  });

  const onSubmit = (data: FormData) => {
    createMutation.mutate({ data }, {
      onSuccess: (report) => {
        queryClient.invalidateQueries({ queryKey: getListExpenseReportsQueryKey() });
        toast({ title: "Expense report created" });
        navigate(`/expense-reports/${report.id}`);
      },
      onError: () => toast({ title: "Failed to create report", variant: "destructive" }),
    });
  };

  const InputClass = "w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white";
  const LabelClass = "block text-sm font-medium text-slate-700 mb-1";

  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto w-full">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Create Expense Report</h1>
        <p className="text-slate-500 mt-1">Group related receipts together for submission.</p>
      </div>
      <Card>
        <CardHeader><CardTitle>Report Details</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className={LabelClass}>Report Name</label>
              <input {...register("name")} className={InputClass} placeholder="e.g. Frankfurt Business Trip – June 2024" />
              {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className={LabelClass}>Period</label>
              <input {...register("period")} className={InputClass} placeholder="e.g. June 2024 or Q2 2024" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={LabelClass}>Cost Center</label>
                <select {...register("costCenterId", { setValueAs: v => v ? parseInt(v) : null })} className={InputClass}>
                  <option value="">None</option>
                  {costCenters?.map(cc => <option key={cc.id} value={cc.id}>{cc.code} – {cc.name}</option>)}
                </select>
              </div>
              <div>
                <label className={LabelClass}>Project</label>
                <select {...register("projectId", { setValueAs: v => v ? parseInt(v) : null })} className={InputClass}>
                  <option value="">None</option>
                  {projects?.map(p => <option key={p.id} value={p.id}>{p.code} – {p.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className={LabelClass}>Currency</label>
              <select {...register("currency")} className={InputClass}>
                <option>EUR</option><option>USD</option><option>GBP</option><option>CHF</option>
              </select>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={isSubmitting || createMutation.isPending}>
                {createMutation.isPending ? "Creating..." : "Create Report"}
              </Button>
              <Button type="button" variant="outline" onClick={() => navigate("/expense-reports")}>Cancel</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
