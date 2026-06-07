import { useListTravelRequests } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Search } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { useState } from "react";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  approved: "default",
  submitted: "secondary",
  rejected: "destructive",
  draft: "outline",
};

export default function TravelRequests() {
  const [search, setSearch] = useState("");
  const { data: requests, isLoading } = useListTravelRequests();

  const filtered = requests?.filter(r =>
    !search ||
    r.purpose.toLowerCase().includes(search.toLowerCase()) ||
    r.destination.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto w-full space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Travel Requests</h1>
          <p className="text-slate-500 mt-1">Request and track pre-approval for business travel.</p>
        </div>
        <Link href="/travel-requests/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Request
          </Button>
        </Link>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              placeholder="Search by destination or purpose..."
              className="w-full bg-slate-50 border border-slate-200 rounded-md pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
        <Table>
          <TableHeader className="bg-slate-50/50">
            <TableRow>
              <TableHead>Purpose</TableHead>
              <TableHead>Destination</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead className="text-right">Est. Cost</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-slate-500">Loading...</TableCell></TableRow>
            ) : !filtered?.length ? (
              <TableRow><TableCell colSpan={5} className="text-center py-10 text-slate-500">No travel requests found.</TableCell></TableRow>
            ) : (
              filtered.map(req => (
                <TableRow key={req.id} className="cursor-pointer hover:bg-slate-50/50">
                  <TableCell className="font-medium">
                    <Link href={`/travel-requests/${req.id}`}>
                      <span className="hover:underline text-primary">{req.purpose}</span>
                    </Link>
                  </TableCell>
                  <TableCell>{req.destination}</TableCell>
                  <TableCell>
                    {format(new Date(req.startDate), "MMM d")} – {format(new Date(req.endDate), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {req.estimatedCost.toFixed(2)} {req.currency}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[req.status] ?? "outline"}>{req.status}</Badge>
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
