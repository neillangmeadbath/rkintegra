import { pgTable, text, serial, timestamp, integer, numeric, boolean, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const receiptsTable = pgTable("receipts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  reportId: integer("report_id"),
  imageUrl: text("image_url"),
  fileName: text("file_name"),
  vendor: text("vendor"),
  receiptDate: date("receipt_date", { mode: "string" }),
  grossAmount: numeric("gross_amount"),
  netAmount: numeric("net_amount"),
  taxAmount: numeric("tax_amount"),
  taxRate: numeric("tax_rate"),
  currency: text("currency").notNull().default("EUR"),
  category: text("category"),
  notes: text("notes"),
  costCenterId: integer("cost_center_id"),
  projectId: integer("project_id"),
  status: text("status").notNull().default("pending"),
  ocrConfidence: numeric("ocr_confidence"),
  hash: text("hash"),
  isDuplicate: boolean("is_duplicate").notNull().default(false),
  policyViolation: text("policy_violation"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertReceiptSchema = createInsertSchema(receiptsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReceipt = z.infer<typeof insertReceiptSchema>;
export type Receipt = typeof receiptsTable.$inferSelect;
