import { pgTable, text, serial, timestamp, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const expenseReportsTable = pgTable("expense_reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  name: text("name").notNull(),
  period: text("period"),
  costCenterId: integer("cost_center_id"),
  projectId: integer("project_id"),
  status: text("status").notNull().default("draft"),
  totalAmount: numeric("total_amount").notNull().default("0"),
  currency: text("currency").notNull().default("EUR"),
  rejectionReason: text("rejection_reason"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  approvedById: integer("approved_by_id"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  reimbursedAt: timestamp("reimbursed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertExpenseReportSchema = createInsertSchema(expenseReportsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertExpenseReport = z.infer<typeof insertExpenseReportSchema>;
export type ExpenseReport = typeof expenseReportsTable.$inferSelect;
