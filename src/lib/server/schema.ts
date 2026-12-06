import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

// Keys match the column names, so a row reads the same in SQL, in code and in the admin panel.
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    /** "reload": a customer's reload or bill payment, sent through ZReload.
     *  "partner_deposit": a partner's wallet top-up (etabets). Never sent to ZReload: the partner credits its own wallet. */
    kind: text("kind").notNull().default("reload"),
    provider_key: text("provider_key").notNull(),
    provider_code: text("provider_code").notNull(),
    provider_name: text("provider_name").notNull(),
    /** Reload: phone or account number. Partner deposit: the partner's player id. */
    account_number: text("account_number").notNull(),
    amount_cents: integer("amount_cents").notNull(),
    fee_cents: integer("fee_cents").notNull(),
    total_cents: integer("total_cents").notNull(),
    customer_mobile: text("customer_mobile"),
    customer_name: text("customer_name"),
    customer_email: text("customer_email"),
    status: text("status").notNull(),
    checkout_id: text("checkout_id"),
    checkout_url: text("checkout_url"),
    payment_id: text("payment_id"),
    zreload_ref: text("zreload_ref"),
    zreload_code: integer("zreload_code"),
    zreload_message: text("zreload_message"),
    zreload_raw: text("zreload_raw"),
    attempts: integer("attempts").notNull().default(0),
    note: text("note"),
    client_ip: text("client_ip"),
    /** Partner deposits only. */
    partner: text("partner"),
    partner_ref: text("partner_ref"),
    partner_return_url: text("partner_return_url"),
    partner_notified_at: ts("partner_notified_at"),
    created_at: ts("created_at").notNull().defaultNow(),
    updated_at: ts("updated_at").notNull().defaultNow(),
    paid_at: ts("paid_at"),
    completed_at: ts("completed_at"),
  },
  (t) => [
    index("orders_status").on(t.status),
    index("orders_created").on(t.created_at),
    index("orders_mobile").on(t.customer_mobile),
    // A partner's order number maps to exactly one of our orders: a repeated open() returns the same one.
    uniqueIndex("orders_partner_ref").on(t.partner, t.partner_ref).where(sql`${t.partner} IS NOT NULL`),
  ],
);

export type OrderRow = typeof orders.$inferSelect;
