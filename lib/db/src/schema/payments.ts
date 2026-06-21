import { numeric, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { bookingsTable } from "./bookings";

export const paymentsTable = pgTable("payments", {
  id: text("id").primaryKey(),
  bookingId: text("booking_id")
    .notNull()
    .references(() => bookingsTable.id),
  merchantReference: text("merchant_reference").notNull(),
  transactionUuid: text("transaction_uuid").notNull(),
  cybersourceTransactionId: text("cybersource_transaction_id"),
  // decision: ACCEPT | DECLINE | ERROR | REVIEW | CANCEL
  decision: text("decision"),
  reasonCode: text("reason_code"),
  authCode: text("auth_code"),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  // method: cybersource | mock
  method: text("method").notNull().default("cybersource"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  // Stored form fields (JSON, no secret key)
  formFieldsJson: text("form_fields_json"),
  // Raw Cybersource callback JSON for audit
  callbackPayload: text("callback_payload"),
  // status: pending | accepted | review | declined | failed | cancelled | paid (mock)
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertPaymentSchema = createInsertSchema(paymentsTable).omit({
  createdAt: true,
  updatedAt: true,
});
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof paymentsTable.$inferSelect;
