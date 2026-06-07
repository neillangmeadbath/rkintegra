import { useState } from "react";
import { useCalculatePerDiem, useCalculateMileage, useGetAllowanceRates } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const InputClass = "w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white";
const LabelClass = "block text-sm font-medium text-slate-700 mb-1";

export default function Allowances() {
  const { data: rates } = useGetAllowanceRates();
  const perDiemMutation = useCalculatePerDiem();
  const mileageMutation = useCalculateMileage();

  // Per Diem state
  const [perDiem, setPerDiem] = useState({
    startDate: "", endDate: "", destination: "",
    breakfastDays: 0, lunchDays: 0, dinnerDays: 0,
  });

  // Mileage state
  const [mileage, setMileage] = useState({
    origin: "", destination: "", distance: 0, vehicleType: "car", isCompanyCar: false,
  });

  const calcPerDiem = () => {
    perDiemMutation.mutate({
      data: {
        startDate: perDiem.startDate,
        endDate: perDiem.endDate,
        destination: perDiem.destination,
        breakfastDays: perDiem.breakfastDays,
        lunchDays: perDiem.lunchDays,
        dinnerDays: perDiem.dinnerDays,
      },
    });
  };

  const calcMileage = () => {
    mileageMutation.mutate({
      data: {
        origin: mileage.origin || undefined,
        destination: mileage.destination || undefined,
        distance: mileage.distance,
        vehicleType: mileage.vehicleType as "car" | "motorcycle" | "bicycle",
        isCompanyCar: mileage.isCompanyCar,
      },
    });
  };

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Allowance Calculator</h1>
        <p className="text-slate-500 mt-1">Calculate per diem and mileage reimbursements based on current statutory rates.</p>
      </div>

      <Tabs defaultValue="perdiem">
        <TabsList>
          <TabsTrigger value="perdiem">Per Diem</TabsTrigger>
          <TabsTrigger value="mileage">Mileage</TabsTrigger>
          <TabsTrigger value="rates">Current Rates</TabsTrigger>
        </TabsList>

        <TabsContent value="perdiem" className="space-y-6 mt-6">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Per Diem Calculation</CardTitle>
                <CardDescription>Flat daily allowance for business travel (Germany 2024 rates).</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className={LabelClass}>Destination</label>
                  <input className={InputClass} placeholder="e.g. Munich, Germany" value={perDiem.destination}
                    onChange={e => setPerDiem(p => ({ ...p, destination: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LabelClass}>Departure</label>
                    <input type="datetime-local" className={InputClass} value={perDiem.startDate}
                      onChange={e => setPerDiem(p => ({ ...p, startDate: e.target.value }))} />
                  </div>
                  <div>
                    <label className={LabelClass}>Return</label>
                    <input type="datetime-local" className={InputClass} value={perDiem.endDate}
                      onChange={e => setPerDiem(p => ({ ...p, endDate: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-2">Meals Provided (deducted)</p>
                  <div className="grid grid-cols-3 gap-3">
                    {["breakfastDays", "lunchDays", "dinnerDays"].map(field => (
                      <div key={field}>
                        <label className="block text-xs text-slate-500 mb-1 capitalize">{field.replace("Days", "")}</label>
                        <input type="number" min={0} className={InputClass}
                          value={(perDiem as Record<string, string | number>)[field]}
                          onChange={e => setPerDiem(p => ({ ...p, [field]: parseInt(e.target.value) || 0 }))} />
                      </div>
                    ))}
                  </div>
                </div>
                <Button onClick={calcPerDiem} disabled={!perDiem.startDate || !perDiem.endDate || perDiemMutation.isPending} className="w-full">
                  {perDiemMutation.isPending ? "Calculating..." : "Calculate Per Diem"}
                </Button>
              </CardContent>
            </Card>

            {perDiemMutation.data && (
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader><CardTitle>Result</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-4xl font-bold text-slate-900">
                    {perDiemMutation.data.netAmount.toFixed(2)} <span className="text-lg font-medium text-slate-500">EUR</span>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Duration</span>
                      <span className="font-medium">{perDiemMutation.data.totalDays} days ({perDiemMutation.data.totalHours.toFixed(1)}h)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Base amount</span>
                      <span className="font-medium">{perDiemMutation.data.baseAmount.toFixed(2)} EUR</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Meal deductions</span>
                      <span className="font-medium text-red-600">−{perDiemMutation.data.deductions.toFixed(2)} EUR</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-200">
                      <span className="font-semibold text-slate-700">Net reimbursable</span>
                      <span className="font-bold text-slate-900">{perDiemMutation.data.netAmount.toFixed(2)} EUR</span>
                    </div>
                  </div>
                  {(perDiemMutation.data.breakdown?.length ?? 0) > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">Daily Breakdown</p>
                      {perDiemMutation.data.breakdown?.map((day, i) => (
                        <div key={i} className="flex justify-between text-xs">
                          <span className="text-slate-500">{day.date}</span>
                          <span>{((day.amount ?? 0) - (day.deduction ?? 0)).toFixed(2)} EUR</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="mileage" className="space-y-6 mt-6">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Mileage Reimbursement</CardTitle>
                <CardDescription>Calculate reimbursement for using your personal vehicle.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LabelClass}>From (optional)</label>
                    <input className={InputClass} placeholder="Origin" value={mileage.origin}
                      onChange={e => setMileage(m => ({ ...m, origin: e.target.value }))} />
                  </div>
                  <div>
                    <label className={LabelClass}>To (optional)</label>
                    <input className={InputClass} placeholder="Destination" value={mileage.destination}
                      onChange={e => setMileage(m => ({ ...m, destination: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label className={LabelClass}>Distance (km)</label>
                  <input type="number" min={0} step="0.1" className={InputClass} value={mileage.distance}
                    onChange={e => setMileage(m => ({ ...m, distance: parseFloat(e.target.value) || 0 }))} />
                </div>
                <div>
                  <label className={LabelClass}>Vehicle Type</label>
                  <select className={InputClass} value={mileage.vehicleType}
                    onChange={e => setMileage(m => ({ ...m, vehicleType: e.target.value }))}>
                    <option value="car">Car (€{rates?.mileage.car ?? 0.30}/km)</option>
                    <option value="motorcycle">Motorcycle (€{rates?.mileage.motorcycle ?? 0.20}/km)</option>
                    <option value="bicycle">Bicycle (€{rates?.mileage.bicycle ?? 0.05}/km)</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={mileage.isCompanyCar}
                    onChange={e => setMileage(m => ({ ...m, isCompanyCar: e.target.checked }))}
                    className="rounded border-slate-300" />
                  <span className="text-slate-700">Company car (no reimbursement)</span>
                </label>
                <Button onClick={calcMileage} disabled={!mileage.distance || mileageMutation.isPending} className="w-full">
                  {mileageMutation.isPending ? "Calculating..." : "Calculate Mileage"}
                </Button>
              </CardContent>
            </Card>

            {mileageMutation.data && (
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader><CardTitle>Result</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-4xl font-bold text-slate-900">
                    {mileageMutation.data.amount.toFixed(2)} <span className="text-lg font-medium text-slate-500">EUR</span>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Distance</span>
                      <span className="font-medium">{mileageMutation.data.distance} km</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Rate per km</span>
                      <span className="font-medium">€{mileageMutation.data.ratePerKm.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-200">
                      <span className="font-semibold text-slate-700">Total reimbursable</span>
                      <span className="font-bold text-slate-900">{mileageMutation.data.amount.toFixed(2)} EUR</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="rates" className="mt-6">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle>Mileage Rates</CardTitle><CardDescription>Effective {rates?.effectiveDate}</CardDescription></CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-100"><th className="text-left py-2 text-slate-500 font-medium">Vehicle</th><th className="text-right py-2 text-slate-500 font-medium">Rate/km</th></tr></thead>
                  <tbody>
                    <tr className="border-b border-slate-50"><td className="py-2">Car</td><td className="py-2 text-right font-semibold">€{rates?.mileage.car ?? "—"}</td></tr>
                    <tr className="border-b border-slate-50"><td className="py-2">Motorcycle</td><td className="py-2 text-right font-semibold">€{rates?.mileage.motorcycle ?? "—"}</td></tr>
                    <tr><td className="py-2">Bicycle</td><td className="py-2 text-right font-semibold">€{rates?.mileage.bicycle ?? "—"}</td></tr>
                  </tbody>
                </table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Per Diem Rates (Domestic)</CardTitle></CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-100"><th className="text-left py-2 text-slate-500 font-medium">Type</th><th className="text-right py-2 text-slate-500 font-medium">Rate</th></tr></thead>
                  <tbody>
                    <tr className="border-b border-slate-50"><td className="py-2">Full day (&gt;24h)</td><td className="py-2 text-right font-semibold">€{rates?.perDiem?.domestic?.fullDay ?? "—"}</td></tr>
                    <tr className="border-b border-slate-50"><td className="py-2">Partial day (8–24h)</td><td className="py-2 text-right font-semibold">€{rates?.perDiem?.domestic?.partialDay ?? "—"}</td></tr>
                    <tr><td className="py-2">Accommodation flat rate</td><td className="py-2 text-right font-semibold">€{rates?.perDiem?.domestic?.accommodation ?? "—"}</td></tr>
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
