import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod/v4";
import {
  useCreateReceipt, useListCostCenters, useListProjects, useListExpenseReports, useListVendors,
  getListReceiptsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocation } from "wouter";
import { toast } from "@/hooks/use-toast";
import { Upload } from "lucide-react";

const CATEGORIES = ["Hotel", "Flights", "Train", "Car Rental", "Taxi / Rideshare", "Meals", "Entertainment", "Office Supplies", "Telecommunications", "Conference / Event", "Other"];

const schema = z.object({
  vendor: z.string().optional(),
  receiptDate: z.string().optional(),
  grossAmount: z.number().positive().optional().nullable(),
  netAmount: z.number().positive().optional().nullable(),
  taxRate: z.number().min(0).max(100).optional().nullable(),
  currency: z.string().default("EUR"),
  category: z.string().optional(),
  notes: z.string().optional(),
  costCenterId: z.number().optional().nullable(),
  projectId: z.number().optional().nullable(),
  reportId: z.number().optional().nullable(),
});
type FormData = z.infer<typeof schema>;

export default function NewReceipt() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: costCenters } = useListCostCenters();
  const { data: projects } = useListProjects();
  const { data: reports } = useListExpenseReports();
  const { data: vendors } = useListVendors();
  const createMutation = useCreateReceipt();
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageData, setImageData] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema as any),
    defaultValues: { currency: "EUR" },
  });

  const grossAmount = watch("grossAmount");
  const taxRate = watch("taxRate");

  // Auto-compute net amount when gross and tax rate change
  const computedNet = grossAmount && taxRate ? (grossAmount / (1 + taxRate / 100)) : null;

  const handleFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setImagePreview(result);
      // Extract base64 data
      const base64 = result.split(",")[1];
      setImageData(base64);
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = (data: FormData) => {
    createMutation.mutate({
      data: {
        ...data,
        imageData: imageData ?? undefined,
        fileName: fileName ?? undefined,
        netAmount: computedNet ?? data.netAmount ?? undefined,
      } as Parameters<typeof createMutation.mutate>[0]["data"],
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListReceiptsQueryKey() });
        toast({ title: "Receipt uploaded", description: "OCR extraction complete." });
        navigate("/receipts");
      },
      onError: () => toast({ title: "Failed to upload", variant: "destructive" }),
    });
  };

  const InputClass = "w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white";
  const LabelClass = "block text-sm font-medium text-slate-700 mb-1";
  const ErrorClass = "text-xs text-red-500 mt-1";
  const draftReports = reports?.filter(r => r.status === "draft") ?? [];

  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Upload Receipt</h1>
        <p className="text-slate-500 mt-1">Capture a receipt and fill in the expense details.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Image Upload */}
        <Card>
          <CardHeader><CardTitle className="text-base">Receipt Image</CardTitle></CardHeader>
          <CardContent>
            <label className="block">
              <input type="file" accept="image/*,application/pdf" className="hidden"
                onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
              {imagePreview ? (
                <div className="relative rounded-lg overflow-hidden border border-slate-200 cursor-pointer hover:opacity-90 transition-opacity">
                  <img src={imagePreview} alt="Receipt" className="w-full max-h-48 object-contain bg-slate-50" />
                  <div className="absolute bottom-2 right-2 bg-white/80 text-xs text-slate-600 px-2 py-1 rounded">Click to change</div>
                </div>
              ) : (
                <div className="border-2 border-dashed border-slate-200 rounded-lg p-10 text-center cursor-pointer hover:border-primary hover:bg-slate-50 transition-colors">
                  <Upload className="h-8 w-8 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-medium text-slate-600">Drop an image or click to browse</p>
                  <p className="text-xs text-slate-400 mt-1">JPG, PNG, PDF up to 20 MB</p>
                </div>
              )}
            </label>
          </CardContent>
        </Card>

        {/* Expense Details */}
        <Card>
          <CardHeader><CardTitle className="text-base">Expense Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 sm:col-span-1">
                <label className={LabelClass}>Vendor</label>
                <input {...register("vendor")} list="vendors-list" className={InputClass} placeholder="Search or type vendor name" />
                <datalist id="vendors-list">
                  {vendors?.map(v => <option key={v.id} value={v.name} />)}
                </datalist>
              </div>
              <div>
                <label className={LabelClass}>Receipt Date</label>
                <input type="date" {...register("receiptDate")} className={InputClass} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className={LabelClass}>Gross Amount</label>
                <input type="number" step="0.01" {...register("grossAmount", { valueAsNumber: true })} className={InputClass} placeholder="0.00" />
                {errors.grossAmount && <p className={ErrorClass}>{errors.grossAmount.message}</p>}
              </div>
              <div>
                <label className={LabelClass}>VAT Rate %</label>
                <input type="number" step="0.1" min={0} max={100} {...register("taxRate", { valueAsNumber: true })} className={InputClass} placeholder="19" />
              </div>
              <div>
                <label className={LabelClass}>Net (computed)</label>
                <div className={`${InputClass} bg-slate-50 text-slate-500`}>
                  {computedNet ? computedNet.toFixed(2) : "—"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={LabelClass}>Currency</label>
                <select {...register("currency")} className={InputClass}>
                  <option>EUR</option><option>USD</option><option>GBP</option><option>CHF</option>
                </select>
              </div>
              <div>
                <label className={LabelClass}>Category</label>
                <select {...register("category")} className={InputClass}>
                  <option value="">Select category</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className={LabelClass}>Notes</label>
              <textarea {...register("notes")} rows={2} className={InputClass} placeholder="Optional notes or purpose" />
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
                <label className={LabelClass}>Assign to Report</label>
                <select {...register("reportId", { setValueAs: v => v ? parseInt(v) : null })} className={InputClass}>
                  <option value="">Unassigned</option>
                  {draftReports.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3">
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Uploading..." : "Save Receipt"}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate("/receipts")}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
