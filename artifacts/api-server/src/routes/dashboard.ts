import { Router } from "express";
import { db, expenseReportsTable, receiptsTable, travelRequestsTable, auditLogTable, usersTable } from "@workspace/db";
import { eq, and, gte, lt, desc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

// GET /api/dashboard/summary
router.get("/summary", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const isAdmin = ["administrator", "accounting", "management"].includes(user.role);
    const isApprover = user.role === "approver" || isAdmin;

    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const firstOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    // All expense reports
    const allReports = await db.select().from(expenseReportsTable);

    // Filter by user if not admin
    const myReports = isAdmin ? allReports : allReports.filter(r => r.userId === user.id);

    // Status breakdown
    const reportsByStatus = {
      draft: 0, submitted: 0, approved: 0, rejected: 0, reimbursed: 0,
    };
    myReports.forEach(r => {
      reportsByStatus[r.status as keyof typeof reportsByStatus] = (reportsByStatus[r.status as keyof typeof reportsByStatus] ?? 0) + 1;
    });

    // This month spend (approved + reimbursed)
    const thisMonthReports = myReports.filter(r =>
      r.approvedAt && r.approvedAt >= firstOfMonth &&
      (r.status === "approved" || r.status === "reimbursed")
    );
    const thisMonthSpend = thisMonthReports.reduce((s, r) => s + parseFloat(r.totalAmount ?? "0"), 0);

    // Last month spend
    const lastMonthReports = myReports.filter(r =>
      r.approvedAt && r.approvedAt >= firstOfLastMonth && r.approvedAt < firstOfMonth &&
      (r.status === "approved" || r.status === "reimbursed")
    );
    const lastMonthSpend = lastMonthReports.reduce((s, r) => s + parseFloat(r.totalAmount ?? "0"), 0);

    // Total reimbursed
    const totalReimbursed = myReports
      .filter(r => r.status === "reimbursed")
      .reduce((s, r) => s + parseFloat(r.totalAmount ?? "0"), 0);

    // Pending counts
    const pendingReports = myReports.filter(r => r.status === "draft" || r.status === "rejected").length;
    const pendingApprovals = isApprover
      ? allReports.filter(r => r.status === "submitted").length
      : 0;

    // Top spending categories from receipts
    const receipts = await db.select().from(receiptsTable);
    const myReceipts = isAdmin ? receipts : receipts.filter(r => r.userId === user.id);
    const catMap: Record<string, { category: string; amount: number; count: number; currency: string }> = {};
    myReceipts.forEach(r => {
      const cat = r.category ?? "Uncategorized";
      if (!catMap[cat]) catMap[cat] = { category: cat, amount: 0, count: 0, currency: "EUR" };
      catMap[cat].amount += r.grossAmount ? parseFloat(r.grossAmount) : 0;
      catMap[cat].count += 1;
    });
    const topCategories = Object.values(catMap)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    return res.json({
      pendingReports,
      pendingApprovals,
      thisMonthSpend,
      lastMonthSpend,
      totalReimbursed,
      reportsByStatus,
      topCategories,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/recent-activity
router.get("/recent-activity", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const isAdmin = ["administrator", "accounting", "management"].includes(user.role);

    const logs = await db.select({
      log: auditLogTable,
      userName: usersTable.firstName,
      userLastName: usersTable.lastName,
    })
      .from(auditLogTable)
      .leftJoin(usersTable, eq(auditLogTable.userId, usersTable.id))
      .orderBy(desc(auditLogTable.timestamp))
      .limit(20);

    const filtered = isAdmin ? logs : logs.filter(l => l.log.userId === user.id);

    return res.json(filtered.slice(0, 10).map((l, i) => {
      const actionMap: Record<string, string> = {
        create: `${l.log.entityType}_uploaded`,
        submit: "report_submitted",
        approve: "report_approved",
        reject: "report_rejected",
        reimburse: "report_reimbursed",
      };
      return {
        id: l.log.id,
        type: actionMap[l.log.action] ?? "receipt_uploaded",
        title: `${l.log.entityType} ${l.log.action}d`,
        description: l.log.newValue ? JSON.parse(l.log.newValue)?.name ?? null : null,
        amount: null,
        currency: "EUR",
        entityId: l.log.entityId,
        entityType: l.log.entityType,
        userName: l.userName && l.userLastName ? `${l.userName} ${l.userLastName}` : (l.userName ?? null),
        timestamp: l.log.timestamp,
      };
    }));
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/pending-approvals
router.get("/pending-approvals", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const isApprover = ["approver", "accounting", "administrator"].includes(user.role);

    if (!isApprover) return res.json([]);

    const submittedReports = await db.select({
      report: expenseReportsTable,
      userName: usersTable.firstName,
      userLastName: usersTable.lastName,
    })
      .from(expenseReportsTable)
      .leftJoin(usersTable, eq(expenseReportsTable.userId, usersTable.id))
      .where(eq(expenseReportsTable.status, "submitted"));

    const submittedTravelRequests = await db.select({
      request: travelRequestsTable,
      userName: usersTable.firstName,
      userLastName: usersTable.lastName,
    })
      .from(travelRequestsTable)
      .leftJoin(usersTable, eq(travelRequestsTable.userId, usersTable.id))
      .where(eq(travelRequestsTable.status, "submitted"));

    const now = new Date();

    const pendingItems = [
      ...submittedReports.map(({ report, userName, userLastName }) => ({
        id: report.id,
        type: "expense_report" as const,
        title: report.name,
        submittedBy: userName && userLastName ? `${userName} ${userLastName}` : (userName ?? "Unknown"),
        submittedAt: report.submittedAt?.toISOString() ?? report.createdAt.toISOString(),
        amount: parseFloat(report.totalAmount ?? "0"),
        currency: report.currency,
        status: report.status,
        daysWaiting: Math.floor((now.getTime() - (report.submittedAt ?? report.createdAt).getTime()) / (1000 * 60 * 60 * 24)),
        hasViolations: false,
      })),
      ...submittedTravelRequests.map(({ request, userName, userLastName }) => ({
        id: request.id,
        type: "travel_request" as const,
        title: `${request.purpose} - ${request.destination}`,
        submittedBy: userName && userLastName ? `${userName} ${userLastName}` : (userName ?? "Unknown"),
        submittedAt: request.createdAt.toISOString(),
        amount: parseFloat(request.estimatedCost ?? "0"),
        currency: request.currency,
        status: request.status,
        daysWaiting: Math.floor((now.getTime() - request.createdAt.getTime()) / (1000 * 60 * 60 * 24)),
        hasViolations: false,
      })),
    ];

    return res.json(pendingItems.sort((a, b) => b.daysWaiting - a.daysWaiting));
  } catch (err) {
    next(err);
  }
});

export default router;
