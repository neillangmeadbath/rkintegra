import { Router } from "express";
import { db, usersTable, costCentersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole, logAudit, type AuthRequest } from "../middlewares/auth";

const router = Router();

router.use(requireAuth);

// GET /api/users
router.get("/", requireRole("administrator", "accounting", "management"), async (req: AuthRequest, res, next) => {
  try {
    const { role, status } = req.query as { role?: string; status?: string };

    let query = db.select({
      user: usersTable,
      costCenterName: costCentersTable.name,
    })
      .from(usersTable)
      .leftJoin(costCentersTable, eq(usersTable.costCenterId, costCentersTable.id));

    const results = await query;

    let filtered = results;
    if (role) filtered = filtered.filter(r => r.user.role === role);
    if (status) filtered = filtered.filter(r => r.user.status === status);

    return res.json(filtered.map(({ user, costCenterName }) => ({ ...user, costCenterName: costCenterName ?? null })));
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:id
router.get("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const results = await db.select({
      user: usersTable,
      costCenterName: costCentersTable.name,
    })
      .from(usersTable)
      .leftJoin(costCentersTable, eq(usersTable.costCenterId, costCentersTable.id))
      .where(eq(usersTable.id, id))
      .limit(1);

    if (!results.length) return res.status(404).json({ error: "User not found" });

    const { user, costCenterName } = results[0];
    return res.json({ ...user, costCenterName: costCenterName ?? null });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/:id
router.patch("/:id", requireRole("administrator"), async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const { firstName, lastName, department, role, status, costCenterId } = req.body;

    const [updated] = await db.update(usersTable)
      .set({ firstName, lastName, department, role, status, costCenterId: costCenterId ?? null })
      .where(eq(usersTable.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "User not found" });

    await logAudit(req.dbUser!.id, "user", id, "update", null, { role, status });

    const results = await db.select({
      user: usersTable,
      costCenterName: costCentersTable.name,
    })
      .from(usersTable)
      .leftJoin(costCentersTable, eq(usersTable.costCenterId, costCentersTable.id))
      .where(eq(usersTable.id, id))
      .limit(1);

    const { user, costCenterName } = results[0];
    return res.json({ ...user, costCenterName: costCenterName ?? null });
  } catch (err) {
    next(err);
  }
});

export default router;
