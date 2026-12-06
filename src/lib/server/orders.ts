import "server-only";
import crypto from "node:crypto";
import { and, desc, eq, gte, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "./db";
import { orders, type OrderRow } from "./schema";

/**
 * Order lifecycle:
 *
 *   pending ──(payment confirmed)──► paid ──(claimed)──► processing ──► completed   (ZReload 101, or a partner deposit)
 *      │                                                     │       ├─► submitted   (ZReload 102/103)
 *      └──(checkout failed / canceled)──► canceled           │       ├─► failed      (ZReload 9xx: needs retry or refund)
 *      └──(partner checkout expired)────► expired            │       └─► review      (no clear answer: check ZReload before retrying)
 *                                                  refunded ◄┘ (admin)
 *
 * "canceled" is not final: a customer can still pay the same checkout after a failed card attempt.
 * "expired" is final and only used for partner deposits, whose partner needs a definite FAILED.
 */
export type OrderStatus =
  | "pending"
  | "paid"
  | "processing"
  | "completed"
  | "submitted"
  | "failed"
  | "review"
  | "canceled"
  | "expired"
  | "refunded";

export type OrderKind = "reload" | "partner_deposit";

/** An order as the rest of the app sees it: dates as ISO strings. */
export type Order = Omit<
  OrderRow,
  "kind" | "status" | "created_at" | "updated_at" | "paid_at" | "completed_at" | "partner_notified_at"
> & {
  kind: OrderKind;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
  completed_at: string | null;
  partner_notified_at: string | null;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

function toOrder(r: OrderRow): Order {
  return {
    ...r,
    kind: r.kind as OrderKind,
    status: r.status as OrderStatus,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
    paid_at: iso(r.paid_at),
    completed_at: iso(r.completed_at),
    partner_notified_at: iso(r.partner_notified_at),
  };
}

const now = () => new Date();

/** Short, unguessable, easy to read out over the phone: MMP + 10 chars, no 0/O/1/I. */
export function newOrderId(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(10);
  let s = "";
  for (const b of bytes) s += alphabet[b % alphabet.length];
  return "MMP" + s;
}

export interface NewOrder {
  kind?: OrderKind;
  provider_key: string;
  provider_code: string;
  provider_name: string;
  account_number: string;
  amount_cents: number;
  fee_cents: number;
  customer_mobile?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  client_ip?: string | null;
  partner?: string | null;
  partner_ref?: string | null;
  partner_return_url?: string | null;
}

export async function createOrder(o: NewOrder): Promise<Order> {
  const [row] = await db()
    .insert(orders)
    .values({
      id: newOrderId(),
      kind: o.kind ?? "reload",
      provider_key: o.provider_key,
      provider_code: o.provider_code,
      provider_name: o.provider_name,
      account_number: o.account_number,
      amount_cents: o.amount_cents,
      fee_cents: o.fee_cents,
      total_cents: o.amount_cents + o.fee_cents,
      customer_mobile: o.customer_mobile ?? null,
      customer_name: o.customer_name ?? null,
      customer_email: o.customer_email ?? null,
      client_ip: o.client_ip ?? null,
      partner: o.partner ?? null,
      partner_ref: o.partner_ref ?? null,
      partner_return_url: o.partner_return_url ?? null,
      status: "pending",
    })
    .returning();
  return toOrder(row);
}

export async function getOrder(id: string): Promise<Order | undefined> {
  const [row] = await db().select().from(orders).where(eq(orders.id, id)).limit(1);
  return row ? toOrder(row) : undefined;
}

export async function getPartnerOrder(partner: string, ref: string): Promise<Order | undefined> {
  const [row] = await db()
    .select()
    .from(orders)
    .where(and(eq(orders.partner, partner), eq(orders.partner_ref, ref)))
    .limit(1);
  return row ? toOrder(row) : undefined;
}

export async function setCheckout(id: string, checkoutId: string, checkoutUrl: string) {
  await db()
    .update(orders)
    .set({ checkout_id: checkoutId, checkout_url: checkoutUrl, updated_at: now() })
    .where(eq(orders.id, id));
}

/** pending|canceled -> paid. Returns true if this call changed it. Safe to call twice. */
export async function markPaid(id: string, paymentId: string): Promise<boolean> {
  const t = now();
  const r = await db()
    .update(orders)
    .set({ status: "paid", payment_id: paymentId, paid_at: t, updated_at: t })
    .where(and(eq(orders.id, id), inArray(orders.status, ["pending", "canceled"])))
    .returning({ id: orders.id });
  return r.length === 1;
}

export async function markCanceled(id: string) {
  await db()
    .update(orders)
    .set({ status: "canceled", updated_at: now() })
    .where(and(eq(orders.id, id), eq(orders.status, "pending")));
}

/** The checkout can no longer be paid. Final. */
export async function markExpired(id: string) {
  await db()
    .update(orders)
    .set({ status: "expired", updated_at: now() })
    .where(and(eq(orders.id, id), inArray(orders.status, ["pending", "canceled"])));
}

/**
 * Atomically take the right to send the reload. Only one caller ever wins for a given state,
 * so the webhook and the return page can never both send it.
 */
export async function claimForFulfilment(id: string, from: OrderStatus[] = ["paid"]): Promise<Order | undefined> {
  const [row] = await db()
    .update(orders)
    .set({ status: "processing", attempts: sql`${orders.attempts} + 1`, updated_at: now() })
    .where(and(eq(orders.id, id), inArray(orders.status, from)))
    .returning();
  return row ? toOrder(row) : undefined;
}

export async function recordFulfilment(
  id: string,
  result: { status: OrderStatus; ref: string | null; code: number | null; message: string; raw: string },
) {
  const t = now();
  await db()
    .update(orders)
    .set({
      status: result.status,
      zreload_ref: result.ref,
      zreload_code: result.code,
      zreload_message: result.message,
      zreload_raw: result.raw.slice(0, 4000),
      ...(result.status === "completed" ? { completed_at: t } : {}),
      updated_at: t,
    })
    .where(eq(orders.id, id));
}

export async function setStatus(id: string, status: OrderStatus, note?: string) {
  await db()
    .update(orders)
    .set({ status, ...(note ? { note } : {}), updated_at: now() })
    .where(eq(orders.id, id));
}

export async function markPartnerNotified(id: string) {
  await db().update(orders).set({ partner_notified_at: now() }).where(eq(orders.id, id));
}

export async function listOrders(opts: { status?: string; q?: string; limit?: number } = {}): Promise<Order[]> {
  const where: SQL[] = [];
  if (opts.status) where.push(eq(orders.status, opts.status));
  if (opts.q) {
    const like = `%${opts.q}%`;
    where.push(
      or(
        ilike(orders.id, like),
        ilike(orders.account_number, like),
        ilike(orders.customer_mobile, like),
        ilike(orders.partner_ref, like),
      )!,
    );
  }
  const rows = await db()
    .select()
    .from(orders)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(orders.created_at))
    .limit(opts.limit ?? 200);
  return rows.map(toOrder);
}

export async function orderStats() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const rows = await db()
    .select({
      status: orders.status,
      count: sql<number>`count(*)::int`,
      total: sql<number>`coalesce(sum(${orders.total_cents}), 0)::int`,
    })
    .from(orders)
    .where(gte(orders.created_at, since))
    .groupBy(orders.status);
  return rows as { status: OrderStatus; count: number; total: number }[];
}

/** What the customer-facing status page may see. Never exposes raw provider responses. */
export function publicOrder(o: Order) {
  return {
    id: o.id,
    providerKey: o.provider_key,
    providerName: o.provider_name,
    accountNumber: o.account_number,
    amountCents: o.amount_cents,
    feeCents: o.fee_cents,
    totalCents: o.total_cents,
    status: o.status,
    createdAt: o.created_at,
    paidAt: o.paid_at,
    completedAt: o.completed_at,
  };
}
export type PublicOrder = ReturnType<typeof publicOrder>;
