import { Router } from "express";
import { db, costCentersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole, type AuthRequest } from "../middlewares/auth";

const router = Router();

router.use(requireAuth);

// GET /api/cost-centers
router.get("/", async (_req, res, next) => {
  try {
    const items = await db.select().from(costCentersTable).orderBy(costCentersTable.code);
    return res.json(items);
  } catch (err) {
    next(err);
  }
});

// POST /api/cost-centers
router.post("/", requireRole("administrator"), async (req: AuthRequest, res, next) => {
  try {
    const { code, name, description } = req.body;
    if (!code || !name) return res.status(400).json({ error: "code and name are required" });

    const [item] = await db.insert(costCentersTable).values({ code, name, description }).returning();
    return res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

export default router;
