import { Router } from "express";
import { db, receiptsTable, expenseReportsTable, costCentersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole, type AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

// GET /api/reports/by-category
router.get("/by-category", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const isAdmin = ["administrator", "accounting", "management"].includes(user.role);
    const { from, to } = req.query as Record<string, string>;

    let receipts = await db.select().from(receiptsTable);

    if (!isAdmin) receipts = receipts.filter(r => r.userId === user.id);
    if (from) receipts = receipts.filter(r => r.receiptDate && r.receiptDate >= from);
    if (to) receipts = receipts.filter(r => r.receiptDate && r.receiptDate <= to);

    const catMap: Record<string, { category: string; amount: number; count: number; currency: string }> = {};
    receipts.forEach(r => {
      const cat = r.category ?? "Uncategorized";
      if (!catMap[cat]) catMap[cat] = { category: cat, amount: 0, count: 0, currency: "EUR" };
      catMap[cat].amount += r.grossAmount ? parseFloat(r.grossAmount) : 0;
      catMap[cat].count += 1;
    });

    return res.json(Object.values(catMap).sort((a, b) => b.amount - a.amount));
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/by-cost-center
router.get("/by-cost-center", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const isAdmin = ["administrator", "accounting", "management"].includes(user.role);
    const { from, to } = req.query as Record<string, string>;

    const results = await db.select({
      receipt: receiptsTable,
      costCenterName: costCentersTable.name,
    })
      .from(receiptsTable)
      .leftJoin(costCentersTable, eq(receiptsTable.costCenterId, costCentersTable.id));

    let filtered = results;
    if (!isAdmin) filtered = filtered.filter(r => r.receipt.userId === user.id);
    if (from) filtered = filtered.filter(r => r.receipt.receiptDate && r.receipt.receiptDate >= from);
    if (to) filtered = filtered.filter(r => r.receipt.receiptDate && r.receipt.receiptDate <= to);

    const ccMap: Record<string, { costCenterId: number; costCenterName: string; amount: number; count: number; currency: string }> = {};
    filtered.forEach(({ receipt, costCenterName }) => {
      const key = receipt.costCenterId ? String(receipt.costCenterId) : "none";
      const name = costCenterName ?? "Unassigned";
      if (!ccMap[key]) ccMap[key] = { costCenterId: receipt.costCenterId ?? 0, costCenterName: name, amount: 0, count: 0, currency: "EUR" };
      ccMap[key].amount += receipt.grossAmount ? parseFloat(receipt.grossAmount) : 0;
      ccMap[key].count += 1;
    });

    return res.json(Object.values(ccMap).sort((a, b) => b.amount - a.amount));
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/monthly-trend
router.get("/monthly-trend", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const isAdmin = ["administrator", "accounting", "management"].includes(user.role);

    let reports = await db.select().from(expenseReportsTable);
    if (!isAdmin) reports = reports.filter(r => r.userId === user.id);

    const monthMap: Record<string, { month: number; year: number; label: string; totalAmount: number; reportCount: number; currency: string }> = {};
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    reports.forEach(r => {
      if (r.status !== "approved" && r.status !== "reimbursed") return;
      const date = r.approvedAt ?? r.createdAt;
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      if (!monthMap[key]) {
        monthMap[key] = {
          month: date.getMonth() + 1,
          year: date.getFullYear(),
          label: `${monthNames[date.getMonth()]} ${date.getFullYear()}`,
          totalAmount: 0,
          reportCount: 0,
          currency: "EUR",
        };
      }
      monthMap[key].totalAmount += parseFloat(r.totalAmount ?? "0");
      monthMap[key].reportCount += 1;
    });

    // Fill last 12 months
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!monthMap[key]) {
        monthMap[key] = {
          month: d.getMonth() + 1,
          year: d.getFullYear(),
          label: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
          totalAmount: 0,
          reportCount: 0,
          currency: "EUR",
        };
      }
    }

    return res.json(
      Object.values(monthMap)
        .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
        .slice(-12)
    );
  } catch (err) {
    next(err);
  }
});

export default router;
