import { Router } from "express";
import { db, auditLogTable, usersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, requireRole, type AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);
router.use(requireRole("administrator", "accounting", "auditor", "management"));

// GET /api/audit-trail
router.get("/", async (req: AuthRequest, res, next) => {
  try {
    const { entityType, entityId, userId, limit = "50" } = req.query as Record<string, string>;

    const results = await db.select({
      log: auditLogTable,
      userName: usersTable.firstName,
      userLastName: usersTable.lastName,
    })
      .from(auditLogTable)
      .leftJoin(usersTable, eq(auditLogTable.userId, usersTable.id))
      .orderBy(desc(auditLogTable.timestamp))
      .limit(parseInt(limit));

    let filtered = results;
    if (entityType) filtered = filtered.filter(l => l.log.entityType === entityType);
    if (entityId) filtered = filtered.filter(l => l.log.entityId === parseInt(entityId));
    if (userId) filtered = filtered.filter(l => l.log.userId === parseInt(userId));

    return res.json(filtered.map(({ log, userName, userLastName }) => ({
      ...log,
      userName: userName && userLastName ? `${userName} ${userLastName}` : (userName ?? null),
    })));
  } catch (err) {
    next(err);
  }
});

export default router;
