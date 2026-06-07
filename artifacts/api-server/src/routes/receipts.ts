import { Router } from "express";
import { db, receiptsTable, usersTable, costCentersTable, projectsTable, expenseReportsTable } from "@workspace/db";
import { eq, and, isNull } from "drizzle-orm";
import { requireAuth, logAudit, type AuthRequest } from "../middlewares/auth";
import crypto from "crypto";

const router = Router();
router.use(requireAuth);

const POLICY_LIMITS: Record<string, number> = {
  Hotel: 200,
  "Entertainment": 150,
};

function computeHash(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

async function enrichReceipt(r: typeof receiptsTable.$inferSelect) {
  return {
    ...r,
    grossAmount: r.grossAmount ? parseFloat(r.grossAmount) : null,
    netAmount: r.netAmount ? parseFloat(r.netAmount) : null,
    taxAmount: r.taxAmount ? parseFloat(r.taxAmount) : null,
    taxRate: r.taxRate ? parseFloat(r.taxRate) : null,
    ocrConfidence: r.ocrConfidence ? parseFloat(r.ocrConfidence) : null,
  };
}

// GET /api/receipts
router.get("/", async (req: AuthRequest, res, next) => {
  try {
    const { reportId, status, category, unassigned } = req.query as Record<string, string>;
    const user = req.dbUser!;
    const isAdmin = ["administrator", "accounting", "management"].includes(user.role);

    let query = db.select({
      receipt: receiptsTable,
      userName: usersTable.firstName,
      reportName: expenseReportsTable.name,
    })
      .from(receiptsTable)
      .leftJoin(usersTable, eq(receiptsTable.userId, usersTable.id))
      .leftJoin(expenseReportsTable, eq(receiptsTable.reportId, expenseReportsTable.id));

    const results = await query;
    let filtered = results;

    // Non-admins only see their own
    if (!isAdmin) filtered = filtered.filter(r => r.receipt.userId === user.id);
    if (reportId) filtered = filtered.filter(r => r.receipt.reportId === parseInt(reportId));
    if (status) filtered = filtered.filter(r => r.receipt.status === status);
    if (category) filtered = filtered.filter(r => r.receipt.category === category);
    if (unassigned === "true") filtered = filtered.filter(r => r.receipt.reportId === null);

    return res.json(await Promise.all(filtered.map(async ({ receipt, userName, reportName }) => ({
      ...(await enrichReceipt(receipt)),
      userName: userName ?? null,
      reportName: reportName ?? null,
    }))));
  } catch (err) {
    next(err);
  }
});

// POST /api/receipts
router.post("/", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const body = req.body;

    // Generate hash for duplicate detection
    const hashInput = `${body.vendor ?? ""}|${body.receiptDate ?? ""}|${body.grossAmount ?? ""}`;
    const hash = computeHash(hashInput);

    // Check for duplicates
    const existing = await db.select().from(receiptsTable).where(eq(receiptsTable.hash, hash));
    const isDuplicate = existing.length > 0 && hashInput.length > 5;

    // Policy violation check
    let policyViolation: string | null = null;
    if (body.category && POLICY_LIMITS[body.category] && body.grossAmount) {
      if (parseFloat(body.grossAmount) > POLICY_LIMITS[body.category]) {
        policyViolation = `Exceeds ${body.category} limit of €${POLICY_LIMITS[body.category]}`;
      }
    }

    // Simulate OCR confidence (in a real system, this would come from an OCR service)
    const ocrConfidence = body.imageData ? 0.92 : null;

    const [receipt] = await db.insert(receiptsTable).values({
      userId: user.id,
      reportId: body.reportId ? parseInt(body.reportId) : null,
      imageUrl: body.imageData ? `data:image/jpeg;base64,${body.imageData.substring(0, 50)}...` : null,
      fileName: body.fileName ?? null,
      vendor: body.vendor ?? null,
      receiptDate: body.receiptDate ?? null,
      grossAmount: body.grossAmount != null ? String(body.grossAmount) : null,
      netAmount: body.netAmount != null ? String(body.netAmount) : null,
      taxAmount: body.taxAmount != null ? String(body.taxAmount) : null,
      taxRate: body.taxRate != null ? String(body.taxRate) : null,
      currency: body.currency ?? "EUR",
      category: body.category ?? null,
      notes: body.notes ?? null,
      costCenterId: body.costCenterId ? parseInt(body.costCenterId) : null,
      projectId: body.projectId ? parseInt(body.projectId) : null,
      status: "pending",
      ocrConfidence: ocrConfidence != null ? String(ocrConfidence) : null,
      hash,
      isDuplicate,
      policyViolation,
    }).returning();

    await logAudit(user.id, "receipt", receipt.id, "create", null, { vendor: receipt.vendor, amount: receipt.grossAmount });

    // Update report total if assigned
    if (receipt.reportId) {
      await recalcReportTotal(receipt.reportId);
    }

    return res.status(201).json(await enrichReceipt(receipt));
  } catch (err) {
    next(err);
  }
});

// GET /api/receipts/:id
router.get("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;

    const results = await db.select({
      receipt: receiptsTable,
      userName: usersTable.firstName,
      reportName: expenseReportsTable.name,
    })
      .from(receiptsTable)
      .leftJoin(usersTable, eq(receiptsTable.userId, usersTable.id))
      .leftJoin(expenseReportsTable, eq(receiptsTable.reportId, expenseReportsTable.id))
      .where(eq(receiptsTable.id, id))
      .limit(1);

    if (!results.length) return res.status(404).json({ error: "Receipt not found" });

    const isAdmin = ["administrator", "accounting", "management"].includes(user.role);
    if (!isAdmin && results[0].receipt.userId !== user.id) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const { receipt, userName, reportName } = results[0];
    return res.json({ ...(await enrichReceipt(receipt)), userName: userName ?? null, reportName: reportName ?? null });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/receipts/:id
router.patch("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const body = req.body;

    const [existing] = await db.select().from(receiptsTable).where(eq(receiptsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Receipt not found" });

    const isAdmin = ["administrator", "accounting"].includes(user.role);
    if (!isAdmin && existing.userId !== user.id) return res.status(403).json({ error: "Forbidden" });

    const updates: Partial<typeof receiptsTable.$inferInsert> = {};
    if (body.vendor !== undefined) updates.vendor = body.vendor;
    if (body.receiptDate !== undefined) updates.receiptDate = body.receiptDate;
    if (body.grossAmount !== undefined) updates.grossAmount = String(body.grossAmount);
    if (body.netAmount !== undefined) updates.netAmount = String(body.netAmount);
    if (body.taxAmount !== undefined) updates.taxAmount = String(body.taxAmount);
    if (body.taxRate !== undefined) updates.taxRate = String(body.taxRate);
    if (body.currency !== undefined) updates.currency = body.currency;
    if (body.category !== undefined) updates.category = body.category;
    if (body.notes !== undefined) updates.notes = body.notes;
    if (body.costCenterId !== undefined) updates.costCenterId = body.costCenterId ?? null;
    if (body.projectId !== undefined) updates.projectId = body.projectId ?? null;
    if (body.reportId !== undefined) updates.reportId = body.reportId ?? null;
    if (body.status !== undefined) updates.status = body.status;

    const [updated] = await db.update(receiptsTable).set(updates).where(eq(receiptsTable.id, id)).returning();

    await logAudit(user.id, "receipt", id, "update", existing, updates);

    // Recalculate report totals for old and new reportId
    if (existing.reportId) await recalcReportTotal(existing.reportId);
    if (updated.reportId && updated.reportId !== existing.reportId) await recalcReportTotal(updated.reportId);

    return res.json(await enrichReceipt(updated));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/receipts/:id
router.delete("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;

    const [existing] = await db.select().from(receiptsTable).where(eq(receiptsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Receipt not found" });

    const isAdmin = ["administrator", "accounting"].includes(user.role);
    if (!isAdmin && existing.userId !== user.id) return res.status(403).json({ error: "Forbidden" });

    await db.delete(receiptsTable).where(eq(receiptsTable.id, id));
    await logAudit(user.id, "receipt", id, "delete", existing, null);

    if (existing.reportId) await recalcReportTotal(existing.reportId);

    return res.json({ success: true, message: "Receipt deleted" });
  } catch (err) {
    next(err);
  }
});

async function recalcReportTotal(reportId: number) {
  const receipts = await db.select().from(receiptsTable).where(eq(receiptsTable.reportId, reportId));
  const total = receipts.reduce((sum, r) => sum + (r.grossAmount ? parseFloat(r.grossAmount) : 0), 0);
  await db.update(expenseReportsTable).set({ totalAmount: String(total) }).where(eq(expenseReportsTable.id, reportId));
}

export default router;
