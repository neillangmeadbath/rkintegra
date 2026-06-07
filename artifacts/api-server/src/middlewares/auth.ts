import { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface AuthRequest extends Request {
  dbUser?: typeof usersTable.$inferSelect;
  clerkId?: string;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const auth = getAuth(req);
    const clerkId = auth?.userId;

    if (!clerkId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    req.clerkId = clerkId;

    // JIT provision user from Clerk
    const users = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);

    if (users.length === 0) {
      // User not in DB yet — create from Clerk data
      // The user will need to be seeded via /api/auth/me on first login
      return res.status(401).json({ error: "User not registered. Please complete registration." });
    }

    req.dbUser = users[0];
    next();
  } catch (err) {
    next(err);
  }
};

export const requireRole = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!roles.includes(req.dbUser.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
};

export const optionalAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const auth = getAuth(req);
    const clerkId = auth?.userId;

    if (clerkId) {
      req.clerkId = clerkId;
      const users = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);
      if (users.length > 0) {
        req.dbUser = users[0];
      }
    }

    next();
  } catch {
    next();
  }
};

export const logAudit = async (
  userId: number,
  entityType: string,
  entityId: number,
  action: string,
  oldValue?: unknown,
  newValue?: unknown,
  reason?: string
) => {
  const { auditLogTable } = await import("@workspace/db");
  await db.insert(auditLogTable).values({
    userId,
    entityType,
    entityId,
    action,
    oldValue: oldValue ? JSON.stringify(oldValue) : null,
    newValue: newValue ? JSON.stringify(newValue) : null,
    reason: reason ?? null,
  });
};
