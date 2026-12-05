import "server-only";
import crypto from "node:crypto";
import { db } from "./db";

/**
 * Order lifecycle:
 *
 *   pending ──(payment confirmed)──► paid ──(claimed)──► processing ──► completed   (ZReload 101)
 *      │                                                     │       ├─► submitted   (ZReload 102/103)
 *      └──(checkout failed / canceled)──► canceled           │       ├─► failed      (ZReload 9xx: needs retry or refund)
 *                                                            │       └─► review      (no clear answer: check ZReload before retrying)
 *                                                  refunded ◄┘ (admin)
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
  | "refunded";

export interface Order {
  id: string;
  provider_key: string;
  provider_code: string;
  provider_name: string;
  account_number: string;
  amount_cents: number;
  fee_cents: number;
  total_cents: number;
  customer_mobile: string;
  customer_name: string | null;
  customer_email: string | null;
  status: OrderStatus;
  checkout_id: string | null;
  payment_id: string | null;
  zreload_ref: string | null;
  zreload_code: number | null;
  zreload_message: string | null;
  zreload_raw: string | null;
  attempts: number;
  note: string | null;
  client_ip: string | null;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
  completed_at: string | null;
}

const now = () => new Date().toISOString();

/** Short, unguessable, easy to read out over the phone: MMP + 10 chars, no 0/O/1/I. */
export function newOrderId(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(10);
  let s = "";
  for (const b of bytes) s += alphabet[b % alphabet.length];
  return "MMP" + s;
}

export interface NewOrder {
  provider_key: string;
  provider_code: string;
  provider_name: string;
  account_number: string;
  amount_cents: number;
  fee_cents: number;
  customer_mobile: string;
  customer_name?: string | null;
  customer_email?: string | null;
  client_ip?: string | null;
}

export function createOrder(o: NewOrder): Order {
  const id = newOrderId();
  const t = now();
  db()
    .prepare(
      `INSERT INTO orders (id, provider_key, provider_code, provider_name, account_number, amount_cents, fee_cents, total_cents,
        customer_mobile, customer_name, customer_email, status, client_ip, created_at, updated_at)
       VALUES (@id, @provider_key, @provider_code, @provider_name, @account_number, @amount_cents, @fee_cents, @total_cents,
        @customer_mobile, @customer_name, @customer_email, 'pending', @client_ip, @t, @t)`,
    )
    .run({
      ...o,
      customer_name: o.customer_name ?? null,
      customer_email: o.customer_email ?? null,
      client_ip: o.client_ip ?? null,
      id,
      total_cents: o.amount_cents + o.fee_cents,
      t,
    });
  return getOrder(id)!;
}

export function getOrder(id: string): Order | undefined {
  return db().prepare(`SELECT * FROM orders WHERE id = ?`).get(id) as Order | undefined;
}

export function setCheckout(id: string, checkoutId: string) {
  db().prepare(`UPDATE orders SET checkout_id = ?, updated_at = ? WHERE id = ?`).run(checkoutId, now(), id);
}

/** pending|canceled -> paid. Returns true if this call changed it. Safe to call twice. */
export function markPaid(id: string, paymentId: string): boolean {
  const r = db()
    .prepare(
      `UPDATE orders SET status = 'paid', payment_id = ?, paid_at = ?, updated_at = ?
       WHERE id = ? AND status IN ('pending', 'canceled')`,
    )
    .run(paymentId, now(), now(), id);
  return r.changes === 1;
}

export function markCanceled(id: string) {
  db().prepare(`UPDATE orders SET status = 'canceled', updated_at = ? WHERE id = ? AND status = 'pending'`).run(now(), id);
}

/**
 * Atomically take the right to send the reload. Only one caller ever wins for a given state,
 * so the webhook and the return page can never both send it.
 */
export function claimForFulfilment(id: string, from: OrderStatus[] = ["paid"]): Order | undefined {
  const placeholders = from.map(() => "?").join(",");
  const r = db()
    .prepare(
      `UPDATE orders SET status = 'processing', attempts = attempts + 1, updated_at = ?
       WHERE id = ? AND status IN (${placeholders})`,
    )
    .run(now(), id, ...from);
  return r.changes === 1 ? getOrder(id) : undefined;
}

export function recordFulfilment(
  id: string,
  result: { status: OrderStatus; ref: string; code: number | null; message: string; raw: string },
) {
  const done = result.status === "completed" ? now() : null;
  db()
    .prepare(
      `UPDATE orders SET status = ?, zreload_ref = ?, zreload_code = ?, zreload_message = ?, zreload_raw = ?,
         completed_at = COALESCE(?, completed_at), updated_at = ?
       WHERE id = ?`,
    )
    .run(result.status, result.ref, result.code, result.message, result.raw.slice(0, 4000), done, now(), id);
}

export function setStatus(id: string, status: OrderStatus, note?: string) {
  db()
    .prepare(`UPDATE orders SET status = ?, note = COALESCE(?, note), updated_at = ? WHERE id = ?`)
    .run(status, note ?? null, now(), id);
}

export function listOrders(opts: { status?: string; q?: string; limit?: number } = {}): Order[] {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status) {
    where.push("status = ?");
    params.push(opts.status);
  }
  if (opts.q) {
    where.push("(id LIKE ? OR account_number LIKE ? OR customer_mobile LIKE ?)");
    const like = `%${opts.q}%`;
    params.push(like, like, like);
  }
  const sql = `SELECT * FROM orders ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY created_at DESC LIMIT ?`;
  params.push(opts.limit ?? 200);
  return db().prepare(sql).all(...params) as Order[];
}

export function orderStats() {
  return db()
    .prepare(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(total_cents),0) AS total
       FROM orders WHERE created_at >= date('now','-30 day') GROUP BY status`,
    )
    .all() as { status: OrderStatus; count: number; total: number }[];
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
