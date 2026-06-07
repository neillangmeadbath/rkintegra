import { Router } from "express";
import { db, travelRequestsTable, usersTable, costCentersTable, projectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRole, logAudit, type AuthRequest } from "../middlewares/auth";

const router = Router();
router.use(requireAuth);

function parseRequest(r: typeof travelRequestsTable.$inferSelect) {
  return {
    ...r,
    estimatedCost: parseFloat(r.estimatedCost ?? "0"),
  };
}

async function getRequestWithJoins(id: number) {
  const results = await db.select({
    request: travelRequestsTable,
    userName: usersTable.firstName,
    userLastName: usersTable.lastName,
    costCenterName: costCentersTable.name,
    projectName: projectsTable.name,
  })
    .from(travelRequestsTable)
    .leftJoin(usersTable, eq(travelRequestsTable.userId, usersTable.id))
    .leftJoin(costCentersTable, eq(travelRequestsTable.costCenterId, costCentersTable.id))
    .leftJoin(projectsTable, eq(travelRequestsTable.projectId, projectsTable.id))
    .where(eq(travelRequestsTable.id, id))
    .limit(1);

  if (!results.length) return null;
  const { request, userName, userLastName, costCenterName, projectName } = results[0];
  return {
    ...parseRequest(request),
    userName: userName && userLastName ? `${userName} ${userLastName}` : (userName ?? null),
    costCenterName: costCenterName ?? null,
    projectName: projectName ?? null,
    approvedBy: null as string | null,
  };
}

// GET /api/travel-requests
router.get("/", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const { status, userId } = req.query as Record<string, string>;
    const isAdmin = ["administrator", "accounting", "management", "approver"].includes(user.role);

    const results = await db.select({
      request: travelRequestsTable,
      userName: usersTable.firstName,
      userLastName: usersTable.lastName,
      costCenterName: costCentersTable.name,
    })
      .from(travelRequestsTable)
      .leftJoin(usersTable, eq(travelRequestsTable.userId, usersTable.id))
      .leftJoin(costCentersTable, eq(travelRequestsTable.costCenterId, costCentersTable.id))
      .orderBy(travelRequestsTable.createdAt);

    let filtered = results;
    if (!isAdmin) filtered = filtered.filter(r => r.request.userId === user.id);
    if (userId) filtered = filtered.filter(r => r.request.userId === parseInt(userId));
    if (status) filtered = filtered.filter(r => r.request.status === status);

    return res.json(filtered.map(({ request, userName, userLastName, costCenterName }) => ({
      ...parseRequest(request),
      userName: userName && userLastName ? `${userName} ${userLastName}` : (userName ?? null),
      costCenterName: costCenterName ?? null,
      projectName: null,
      approvedBy: null,
    })));
  } catch (err) {
    next(err);
  }
});

// POST /api/travel-requests
router.post("/", async (req: AuthRequest, res, next) => {
  try {
    const user = req.dbUser!;
    const { purpose, destination, startDate, endDate, estimatedCost, currency, costCenterId, projectId } = req.body;

    if (!purpose || !destination || !startDate || !endDate || estimatedCost == null) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const [request] = await db.insert(travelRequestsTable).values({
      userId: user.id,
      purpose,
      destination,
      startDate,
      endDate,
      estimatedCost: String(estimatedCost),
      currency: currency ?? "EUR",
      costCenterId: costCenterId ?? null,
      projectId: projectId ?? null,
      status: "submitted",
    }).returning();

    await logAudit(user.id, "travel_request", request.id, "create", null, { purpose, destination });

    const enriched = await getRequestWithJoins(request.id);
    return res.status(201).json(enriched);
  } catch (err) {
    next(err);
  }
});

// GET /api/travel-requests/:id
router.get("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const isAdmin = ["administrator", "accounting", "management", "approver"].includes(user.role);

    const request = await getRequestWithJoins(id);
    if (!request) return res.status(404).json({ error: "Travel request not found" });
    if (!isAdmin && request.userId !== user.id) return res.status(403).json({ error: "Forbidden" });

    return res.json(request);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/travel-requests/:id
router.patch("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const body = req.body;

    const [existing] = await db.select().from(travelRequestsTable).where(eq(travelRequestsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.userId !== user.id && !["administrator"].includes(user.role)) return res.status(403).json({ error: "Forbidden" });
    if (existing.status === "approved") return res.status(400).json({ error: "Approved requests cannot be edited" });

    const updates: Partial<typeof travelRequestsTable.$inferInsert> = {};
    if (body.purpose !== undefined) updates.purpose = body.purpose;
    if (body.destination !== undefined) updates.destination = body.destination;
    if (body.startDate !== undefined) updates.startDate = body.startDate;
    if (body.endDate !== undefined) updates.endDate = body.endDate;
    if (body.estimatedCost !== undefined) updates.estimatedCost = String(body.estimatedCost);
    if (body.currency !== undefined) updates.currency = body.currency;
    if (body.costCenterId !== undefined) updates.costCenterId = body.costCenterId ?? null;
    if (body.projectId !== undefined) updates.projectId = body.projectId ?? null;

    await db.update(travelRequestsTable).set(updates).where(eq(travelRequestsTable.id, id));
    await logAudit(user.id, "travel_request", id, "update", existing, updates);

    return res.json(await getRequestWithJoins(id));
  } catch (err) {
    next(err);
  }
});

// POST /api/travel-requests/:id/approve
router.post("/:id/approve", requireRole("approver", "accounting", "administrator"), async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const { comment } = req.body;

    const [existing] = await db.select().from(travelRequestsTable).where(eq(travelRequestsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.status !== "submitted") return res.status(400).json({ error: "Only submitted requests can be approved" });

    await db.update(travelRequestsTable).set({
      status: "approved",
      approvedAt: new Date(),
      approvedById: user.id,
    }).where(eq(travelRequestsTable.id, id));

    await logAudit(user.id, "travel_request", id, "approve", existing, { status: "approved" }, comment);

    const enriched = await getRequestWithJoins(id);
    return res.json({ ...enriched, approvedBy: `${user.firstName} ${user.lastName}` });
  } catch (err) {
    next(err);
  }
});

// POST /api/travel-requests/:id/reject
router.post("/:id/reject", requireRole("approver", "accounting", "administrator"), async (req: AuthRequest, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const user = req.dbUser!;
    const { comment } = req.body;

    const [existing] = await db.select().from(travelRequestsTable).where(eq(travelRequestsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Not found" });
    if (existing.status !== "submitted") return res.status(400).json({ error: "Only submitted requests can be rejected" });

    await db.update(travelRequestsTable).set({
      status: "rejected",
      rejectionReason: comment ?? "No reason provided",
    }).where(eq(travelRequestsTable.id, id));

    await logAudit(user.id, "travel_request", id, "reject", existing, { status: "rejected" }, comment);

    return res.json(await getRequestWithJoins(id));
  } catch (err) {
    next(err);
  }
});

export default router;
