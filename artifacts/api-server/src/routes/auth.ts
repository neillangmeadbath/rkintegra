import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable, costCentersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const router = Router();

// GET /api/auth/me — get or JIT-create the current user
router.get("/me", async (req: AuthRequest, res, next) => {
  try {
    const auth = getAuth(req);
    const clerkId = auth?.userId;

    if (!clerkId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Try to find existing user
    const users = await db.select({
      user: usersTable,
      costCenterName: costCentersTable.name,
    })
      .from(usersTable)
      .leftJoin(costCentersTable, eq(usersTable.costCenterId, costCentersTable.id))
      .where(eq(usersTable.clerkId, clerkId))
      .limit(1);

    if (users.length > 0) {
      const { user, costCenterName } = users[0];
      return res.json({
        ...user,
        costCenterName: costCenterName ?? null,
      });
    }

    // JIT-create user from Clerk session claims
    const sessionClaims = auth?.sessionClaims as Record<string, unknown> | null;
    const email = (sessionClaims?.email as string) ?? "";
    const firstName = (sessionClaims?.given_name as string) ?? (sessionClaims?.firstName as string) ?? "User";
    const lastName = (sessionClaims?.family_name as string) ?? (sessionClaims?.lastName as string) ?? "";

    if (!email) {
      return res.status(400).json({ error: "Could not determine user email from session." });
    }

    const [newUser] = await db.insert(usersTable).values({
      clerkId,
      email,
      firstName,
      lastName,
      role: "traveler",
      status: "active",
    }).returning();

    return res.json({ ...newUser, costCenterName: null });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout — informational (Clerk handles real logout on client)
router.post("/logout", (_req, res) => {
  res.json({ success: true, message: "Logged out" });
});

export default router;
