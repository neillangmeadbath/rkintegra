import { Router } from "express";
import { db, projectsTable, costCentersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole, type AuthRequest } from "../middlewares/auth";

const router = Router();

router.use(requireAuth);

// GET /api/projects
router.get("/", async (_req, res, next) => {
  try {
    const results = await db.select({
      project: projectsTable,
      costCenterName: costCentersTable.name,
    })
      .from(projectsTable)
      .leftJoin(costCentersTable, eq(projectsTable.costCenterId, costCentersTable.id))
      .orderBy(projectsTable.code);

    return res.json(results.map(({ project, costCenterName }) => ({
      ...project,
      costCenterName: costCenterName ?? null,
    })));
  } catch (err) {
    next(err);
  }
});

// POST /api/projects
router.post("/", requireRole("administrator"), async (req: AuthRequest, res, next) => {
  try {
    const { code, name, costCenterId } = req.body;
    if (!code || !name) return res.status(400).json({ error: "code and name are required" });

    const [item] = await db.insert(projectsTable).values({
      code,
      name,
      costCenterId: costCenterId ?? null,
    }).returning();

    const results = await db.select({
      project: projectsTable,
      costCenterName: costCentersTable.name,
    })
      .from(projectsTable)
      .leftJoin(costCentersTable, eq(projectsTable.costCenterId, costCentersTable.id))
      .where(eq(projectsTable.id, item.id))
      .limit(1);

    return res.status(201).json({
      ...results[0].project,
      costCenterName: results[0].costCenterName ?? null,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
