import { Router } from "express";
import { db, vendorsTable } from "@workspace/db";
import { requireAuth, requireRole, type AuthRequest } from "../middlewares/auth";

const router = Router();

router.use(requireAuth);

// GET /api/vendors
router.get("/", async (_req, res, next) => {
  try {
    const items = await db.select().from(vendorsTable).orderBy(vendorsTable.name);
    return res.json(items.map(v => ({
      ...v,
      defaultTaxRate: v.defaultTaxRate ? parseFloat(v.defaultTaxRate) : null,
      isFavorite: false,
    })));
  } catch (err) {
    next(err);
  }
});

// POST /api/vendors
router.post("/", async (req: AuthRequest, res, next) => {
  try {
    const { name, defaultCategory, defaultTaxRate, defaultCostCenterId } = req.body;
    if (!name) return res.status(400).json({ error: "name is required" });

    const [item] = await db.insert(vendorsTable).values({
      name,
      defaultCategory: defaultCategory ?? null,
      defaultTaxRate: defaultTaxRate != null ? String(defaultTaxRate) : null,
      defaultCostCenterId: defaultCostCenterId ?? null,
      isPreset: false,
    }).returning();

    return res.status(201).json({
      ...item,
      defaultTaxRate: item.defaultTaxRate ? parseFloat(item.defaultTaxRate) : null,
      isFavorite: false,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
