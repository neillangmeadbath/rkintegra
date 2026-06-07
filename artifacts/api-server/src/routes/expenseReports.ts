import { Router } from "express";
import { db, expenseReportsTable, receiptsTable, usersTable, costCentersTable, projectsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireRole, logAudit, type AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

function parseReport(r: typeof expenseReportsTable.$inferSelect) {
  return {
    ...r,
    totalAmount: parseFloat(r.totalAmount ?? "0"),
  };
}

async function getReportWithJoins(id: number) {
  const results = await db.select({
    report: expenseReportsTable,
    userName: usersTable.firstName,
    userLastName: usersTable.lastName,
    costCenterName: costCentersTable.name,
    projectName: projectsTable.name,
  })
    .from(expenseReportsTable)
    .leftJoin(usersTable, eq(expenseReportsTable.userId, usersTable.id))
    .leftJoin(costCentersTable, eq(expenseReportsTable.costCenterId, costCentersTable.id))
    .leftJoin(projectsTable, eq(expenseReportsTable.projectId, projectsTable.id))
    .where(eq(expenseReportsTable.id, id))
    .limit(1);

  if (!results.length) return null;
  const { report, userName, userLastName, costCenterName, projectName } = results[0];
  return {
    ...parseReport(report),
    userName: userName && userLastName ? `${userName} ${userLastName}` : (userName ?? null),
    costCenterName: costCenterName ?? null,
    projectName: projectName ?? null,
    receiptCount: 0,
    approvedBy: null as string | null,
  };
}

// GET /api/expense-reports
router.get("/", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const { status, userId } = req.query as Record<string, string>;
    const isAdmin = ["administrator", "accounting", "management", "approver"].includes(user.role);

    const results = await db.select({
      report: expenseReportsTable,
      userName: usersTable.firstName,
      userLastName: usersTable.lastName,
      costCenterName: costCentersTable.name,
      projectName: projectsTable.name,
    })
      .from(expenseReportsTable)
      .leftJoin(usersTable, eq(expenseReportsTable.userId, usersTable.id))
      .leftJoin(costCentersTable, eq(expenseReportsTable.costCenterId, costCentersTable.id))
      .leftJoin(projectsTable, eq(expenseReportsTable.projectId, projectsTable.id))
      .orderBy(expenseReportsTable.createdAt);

    let filtered = results;
    if (!isAdmin) filtered = filtered.filter(r => r.report.userId === user.id);
    if (userId) filtered = filtered.filter(r => r.report.userId === parseInt(userId));
    if (status) filtered = filtered.filter(r => r.report.status === status);

    // Get receipt counts
    const allReceipts = await db.select({ reportId: receiptsTable.reportId }).from(receiptsTable);
    const countByReport = allReceipts.reduce((acc, r) => {
      if (r.reportId) acc[r.reportId] = (acc[r.reportId] ?? 0) + 1;
      return acc;
    }, {} as Record<number, number>);

    return res.json(filtered.map(({ report, userName, userLastName, costCenterName, projectName }) => ({
      ...parseReport(report),
      userName: userName && userLastName ? `${userName} ${userLastName}` : (userName ?? null),
      costCenterName: costCenterName ?? null,
      projectName: projectName ?? null,
      receiptCount: countByReport[report.id] ?? 0,
      approvedBy: null,
    })));
  } catch (err) {
    next(err);
  }
});

// POST /api/expense-reports
router.post("/", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const { name, period, costCenterId, projectId, currency } = req.body;
    if (!name) return res.status(400).json({ error: "name is required" });

    const [report] = await db.insert(expenseReportsTable).values({
      userId: user.id,
      name,
      period: period ?? null,
      costCenterId: costCenterId ?? null,
      projectId: projectId ?? null,
      currency: currency ?? "EUR",
      status: "draft",
      totalAmount: "0",
    }).returning();

    await logAudit(user.id, "expense_report", report.id, "create", null, { name, status: "draft" });

    const enriched = await getReportWithJoins(report.id);
    return res.status(201).json({ ...enriched, receiptCount: 0 });
  } catch (err) {
    next(err);
  }
});

// GET /api/expense-reports/:id
router.get("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const isAdmin = ["administrator", "accounting", "management", "approver"].includes(user.role);

    const report = await getReportWithJoins(id);
    if (!report) return res.status(404).json({ error: "Report not found" });
    if (!isAdmin && report.userId !== user.id) return res.status(403).json({ error: "Forbidden" });

    // Get receipts
    const receipts = await db.select().from(receiptsTable).where(eq(receiptsTable.reportId, id));
    const parsedReceipts = receipts.map(r => ({
      ...r,
      grossAmount: r.grossAmount ? parseFloat(r.grossAmount) : null,
      netAmount: r.netAmount ? parseFloat(r.netAmount) : null,
      taxAmount: r.taxAmount ? parseFloat(r.taxAmount) : null,
      taxRate: r.taxRate ? parseFloat(r.taxRate) : null,
      ocrConfidence: r.ocrConfidence ? parseFloat(r.ocrConfidence) : null,
      userName: null,
      reportName: report.name,
    }));

    // Category breakdown
    const categoryBreakdown = receipts.reduce((acc, r) => {
      const cat = r.category ?? "Uncategorized";
      if (!acc[cat]) acc[cat] = { category: cat, amount: 0, count: 0, currency: r.currency };
      acc[cat].amount += r.grossAmount ? parseFloat(r.grossAmount) : 0;
      acc[cat].count += 1;
      return acc;
    }, {} as Record<string, { category: string; amount: number; count: number; currency: string }>);

    return res.json({
      ...report,
      receiptCount: receipts.length,
      receipts: parsedReceipts,
      categoryBreakdown: Object.values(categoryBreakdown),
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/expense-reports/:id
router.patch("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const body = req.body;

    const [existing] = await db.select().from(expenseReportsTable).where(eq(expenseReportsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Report not found" });
    if (existing.userId !== user.id && !["administrator", "accounting"].includes(user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    if (existing.status !== "draft" && existing.status !== "rejected") {
      return res.status(400).json({ error: "Only draft or rejected reports can be edited" });
    }

    const updates: Partial<typeof expenseReportsTable.$inferInsert> = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.period !== undefined) updates.period = body.period;
    if (body.costCenterId !== undefined) updates.costCenterId = body.costCenterId ?? null;
    if (body.projectId !== undefined) updates.projectId = body.projectId ?? null;

    await db.update(expenseReportsTable).set(updates).where(eq(expenseReportsTable.id, id));
    await logAudit(user.id, "expense_report", id, "update", existing, updates);

    const enriched = await getReportWithJoins(id);
    const receiptCount = await db.select().from(receiptsTable).where(eq(receiptsTable.reportId, id));
    return res.json({ ...enriched, receiptCount: receiptCount.length });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/expense-reports/:id
router.delete("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;

    const [existing] = await db.select().from(expenseReportsTable).where(eq(expenseReportsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Report not found" });
    if (existing.userId !== user.id && !["administrator"].includes(user.role)) return res.status(403).json({ error: "Forbidden" });
    if (existing.status !== "draft") return res.status(400).json({ error: "Only draft reports can be deleted" });

    // Unassign receipts
    await db.update(receiptsTable).set({ reportId: null }).where(eq(receiptsTable.reportId, id));
    await db.delete(expenseReportsTable).where(eq(expenseReportsTable.id, id));
    await logAudit(user.id, "expense_report", id, "delete", existing, null);

    return res.json({ success: true, message: "Report deleted" });
  } catch (err) {
    next(err);
  }
});

// POST /api/expense-reports/:id/submit
router.post("/:id/submit", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;

    const [existing] = await db.select().from(expenseReportsTable).where(eq(expenseReportsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Report not found" });
    if (existing.userId !== user.id) return res.status(403).json({ error: "Forbidden" });
    if (existing.status !== "draft" && existing.status !== "rejected") return res.status(400).json({ error: "Report cannot be submitted" });

    const [updated] = await db.update(expenseReportsTable).set({
      status: "submitted",
      submittedAt: new Date(),
      rejectionReason: null,
    }).where(eq(expenseReportsTable.id, id)).returning();

    await logAudit(user.id, "expense_report", id, "submit", existing, { status: "submitted" });

    const enriched = await getReportWithJoins(id);
    const receiptCount = await db.select().from(receiptsTable).where(eq(receiptsTable.reportId, id));
    return res.json({ ...enriched, receiptCount: receiptCount.length });
  } catch (err) {
    next(err);
  }
});

// POST /api/expense-reports/:id/approve
router.post("/:id/approve", requireRole("approver", "accounting", "administrator"), async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const { comment } = req.body;

    const [existing] = await db.select().from(expenseReportsTable).where(eq(expenseReportsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Report not found" });
    if (existing.status !== "submitted") return res.status(400).json({ error: "Only submitted reports can be approved" });

    const [updated] = await db.update(expenseReportsTable).set({
      status: "approved",
      approvedAt: new Date(),
      approvedById: user.id,
    }).where(eq(expenseReportsTable.id, id)).returning();

    await logAudit(user.id, "expense_report", id, "approve", existing, { status: "approved" }, comment);

    const enriched = await getReportWithJoins(id);
    const receiptCount = await db.select().from(receiptsTable).where(eq(receiptsTable.reportId, id));
    return res.json({ ...enriched, receiptCount: receiptCount.length, approvedBy: `${user.firstName} ${user.lastName}` });
  } catch (err) {
    next(err);
  }
});

// POST /api/expense-reports/:id/reject
router.post("/:id/reject", requireRole("approver", "accounting", "administrator"), async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const { comment } = req.body;

    const [existing] = await db.select().from(expenseReportsTable).where(eq(expenseReportsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Report not found" });
    if (existing.status !== "submitted") return res.status(400).json({ error: "Only submitted reports can be rejected" });

    await db.update(expenseReportsTable).set({
      status: "rejected",
      rejectionReason: comment ?? "No reason provided",
    }).where(eq(expenseReportsTable.id, id));

    await logAudit(user.id, "expense_report", id, "reject", existing, { status: "rejected", reason: comment });

    const enriched = await getReportWithJoins(id);
    const receiptCount = await db.select().from(receiptsTable).where(eq(receiptsTable.reportId, id));
    return res.json({ ...enriched, receiptCount: receiptCount.length });
  } catch (err) {
    next(err);
  }
});

// POST /api/expense-reports/:id/reimburse
router.post("/:id/reimburse", requireRole("accounting", "administrator"), async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;

    const [existing] = await db.select().from(expenseReportsTable).where(eq(expenseReportsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Report not found" });
    if (existing.status !== "approved") return res.status(400).json({ error: "Only approved reports can be reimbursed" });

    await db.update(expenseReportsTable).set({
      status: "reimbursed",
      reimbursedAt: new Date(),
    }).where(eq(expenseReportsTable.id, id));

    await logAudit(user.id, "expense_report", id, "reimburse", existing, { status: "reimbursed" });

    const enriched = await getReportWithJoins(id);
    const receiptCount = await db.select().from(receiptsTable).where(eq(receiptsTable.reportId, id));
    return res.json({ ...enriched, receiptCount: receiptCount.length });
  } catch (err) {
    next(err);
  }
});

export default router;
