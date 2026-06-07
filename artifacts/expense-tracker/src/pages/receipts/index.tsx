import { useListReceipts } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Filter } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

export default function Receipts() {
  const { data: receipts, isLoading } = useListReceipts();

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto w-full space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Receipts</h1>
          <p className="text-slate-500 mt-1">Manage and assign your uploaded receipts.</p>
        </div>
        <Link href="/receipts/new">
          <span className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2 cursor-pointer">
            <Plus className="mr-2 h-4 w-4" />
            Upload Receipt
          </span>
        </Link>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input 
              placeholder="Search receipts..." 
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
              <TableHead>Date</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Report</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-slate-500">
                  Loading receipts...
                </TableCell>
              </TableRow>
            ) : receipts?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-slate-500">
                  No receipts found. Upload your first receipt.
                </TableCell>
              </TableRow>
            ) : (
              receipts?.map((receipt) => (
                <TableRow key={receipt.id}>
                  <TableCell className="font-medium">
                    {receipt.receiptDate ? format(new Date(receipt.receiptDate), "MMM d, yyyy") : "-"}
                  </TableCell>
                  <TableCell>{receipt.vendor || "-"}</TableCell>
                  <TableCell>{receipt.category || "-"}</TableCell>
                  <TableCell className="text-right font-medium">
                    ${receipt.grossAmount?.toFixed(2) || "0.00"} {receipt.currency}
                  </TableCell>
                  <TableCell>
                    <Badge variant={
                      receipt.status === "verified" ? "default" :
                      receipt.status === "rejected" ? "destructive" : "secondary"
                    }>
                      {receipt.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {receipt.reportName ? (
                      <span className="text-sm text-slate-600 truncate max-w-[150px] block">{receipt.reportName}</span>
                    ) : (
                      <span className="text-sm text-slate-400">Unassigned</span>
                    )}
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
