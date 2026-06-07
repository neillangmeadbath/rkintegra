import { useListExpenseReports } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Filter } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

export default function ExpenseReports() {
  const { data: reports, isLoading } = useListExpenseReports();

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto w-full space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Expense Reports</h1>
          <p className="text-slate-500 mt-1">Group receipts into reports for submission.</p>
        </div>
        <Link href="/expense-reports/new">
          <span className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2 cursor-pointer">
            <Plus className="mr-2 h-4 w-4" />
            Create Report
          </span>
        </Link>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input 
              placeholder="Search reports..." 
              className="w-full bg-slate-50 border border-slate-200 rounded-md pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
            />
          </div>
          <Button variant="outline" size="icon">
            <Filter className="h-4 w-4" />
          </Button>
        </div>
        <Table>
          <TableHeader className="bg-slate-50/50">
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Period</TableHead>
              <TableHead>Receipts</TableHead>
              <TableHead className="text-right">Total Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-slate-500">
                  Loading reports...
                </TableCell>
              </TableRow>
            ) : reports?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-slate-500">
                  No reports found. Create your first report.
                </TableCell>
              </TableRow>
            ) : (
              reports?.map((report) => (
                <TableRow key={report.id} className="cursor-pointer hover:bg-slate-50/50 transition-colors">
                  <TableCell className="font-medium">
                    <Link href={`/expense-reports/${report.id}`}>
                      <span className="hover:underline text-primary">{report.name}</span>
                    </Link>
                  </TableCell>
                  <TableCell>{report.period || "-"}</TableCell>
                  <TableCell>{report.receiptCount || 0}</TableCell>
                  <TableCell className="text-right font-medium">
                    ${report.totalAmount?.toFixed(2) || "0.00"} {report.currency}
                  </TableCell>
                  <TableCell>
                    <Badge variant={
                      report.status === "approved" || report.status === "reimbursed" ? "default" :
                      report.status === "rejected" ? "destructive" : 
                      report.status === "submitted" ? "secondary" : "outline"
                    }>
                      {report.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
