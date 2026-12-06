import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/server/admin-auth";
import { listOrders, orderStats, type Order } from "@/lib/server/orders";
import { formatDate, lkr } from "@/lib/format";
import { login, logout, markCompleted, refundOrder, retryOrder } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

const STATUSES = ["", "pending", "paid", "processing", "completed", "submitted", "failed", "review", "canceled", "expired", "refunded"];
const BADGE: Record<string, string> = {
  completed: "bg-lime/25 text-lime-600",
  submitted: "bg-lime/15 text-lime-600",
  pending: "bg-navy/5 text-navy/60",
  canceled: "bg-navy/5 text-navy/40",
  expired: "bg-navy/5 text-navy/40",
  paid: "bg-sky-100 text-sky-700",
  processing: "bg-sky-100 text-sky-700",
  failed: "bg-red-100 text-red-600",
  review: "bg-amber-100 text-amber-700",
  refunded: "bg-violet-100 text-violet-700",
};

type SP = Promise<{ status?: string; q?: string; error?: string }>;

export default async function AdminPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  if (!(await isAdmin())) return <Login error={sp.error} />;

  const orders = await listOrders({ status: sp.status || undefined, q: sp.q?.trim() || undefined });
  const stats = await orderStats();
  const stat = (s: string) => stats.find((x) => x.status === s);
  const attention = (stat("failed")?.count ?? 0) + (stat("review")?.count ?? 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Orders</h1>
        <form action={logout}>
          <button className="rounded-full bg-navy/5 px-4 py-2 text-sm font-bold">Log out</button>
        </form>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Completed (30d)" value={String((stat("completed")?.count ?? 0) + (stat("submitted")?.count ?? 0))} />
        <Stat label="Revenue (30d)" value={lkr((stat("completed")?.total ?? 0) + (stat("submitted")?.total ?? 0))} />
        <Stat label="Need attention" value={String(attention)} warn={attention > 0} href="/admin?status=failed" />
        <Stat label="Abandoned (30d)" value={String((stat("pending")?.count ?? 0) + (stat("canceled")?.count ?? 0))} />
      </div>

      <form className="mt-5 flex flex-col gap-2 sm:flex-row">
        <input name="q" defaultValue={sp.q} placeholder="Search reference, number, mobile" className="flex-1 rounded-xl border border-navy/10 bg-white px-4 py-2.5" />
        <select name="status" defaultValue={sp.status} className="rounded-xl border border-navy/10 bg-white px-4 py-2.5">
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s || "All statuses"}</option>
          ))}
        </select>
        <button className="rounded-xl bg-navy px-5 py-2.5 font-bold text-white">Filter</button>
      </form>

      <div className="mt-4 space-y-2.5">
        {orders.length === 0 && <p className="py-10 text-center text-navy/50">No orders.</p>}
        {orders.map((o) => <OrderRow key={o.id} o={o} />)}
      </div>
    </div>
  );
}

function OrderRow({ o }: { o: Order }) {
  // A partner deposit is never sent to ZReload, and refunding one here would not take back the partner's credit.
  const reload = o.kind === "reload";
  const canRetry = reload && ["paid", "failed", "review"].includes(o.status);
  const canComplete = reload && ["review", "submitted", "failed"].includes(o.status);
  const canRefund = reload && ["failed", "review"].includes(o.status) && o.payment_id;
  return (
    <details className="rounded-2xl bg-white p-4 shadow-card ring-1 ring-navy/5">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-mono text-sm font-bold">{o.id}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${BADGE[o.status] ?? ""}`}>{o.status}</span>
        <span className="text-sm">{o.provider_name}</span>
        <span className="text-sm font-semibold">{o.account_number}</span>
        <span className="ml-auto text-sm font-extrabold">{lkr(o.total_cents)}</span>
        <span className="w-full text-xs text-navy/50 sm:w-auto">{formatDate(o.created_at)}</span>
      </summary>
      <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <Field k="Provider code" v={o.provider_code} />
        <Field k="Amount / fee" v={`${lkr(o.amount_cents)} / ${lkr(o.fee_cents)}`} />
        <Field k="Customer mobile" v={o.customer_mobile ?? "—"} />
        <Field k="Customer" v={[o.customer_name, o.customer_email].filter(Boolean).join(" · ") || "—"} />
        {o.partner && <Field k="Partner order" v={`${o.partner} ${o.partner_ref ?? ""}`} />}
        {o.partner && <Field k="Partner notified" v={o.partner_notified_at ? formatDate(o.partner_notified_at) : "Not yet (it polls too)"} />}
        <Field k="Checkout / payment" v={`${o.checkout_id ?? "—"} / ${o.payment_id ?? "—"}`} />
        <Field k="ZReload ref" v={o.zreload_ref ?? "—"} />
        <Field k="ZReload result" v={o.zreload_code ? `${o.zreload_code} ${o.zreload_message ?? ""}` : (o.zreload_message ?? "—")} />
        <Field k="Attempts" v={String(o.attempts)} />
        {o.note && <Field k="Note" v={o.note} />}
        <Field k="Client IP" v={o.client_ip ?? "—"} />
      </dl>
      {o.zreload_raw && <pre className="mt-3 overflow-x-auto rounded-xl bg-navy/5 p-3 text-xs">{o.zreload_raw}</pre>}
      <div className="mt-4 flex flex-wrap gap-2">
        {canRetry && (
          <form action={retryOrder}>
            <input type="hidden" name="id" value={o.id} />
            <button className="rounded-xl bg-lime px-4 py-2 text-sm font-bold text-navy">
              {o.status === "review" ? "Retry (same ref)" : "Retry send"}
            </button>
          </form>
        )}
        {canComplete && (
          <form action={markCompleted}>
            <input type="hidden" name="id" value={o.id} />
            <button className="rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white">Mark completed</button>
          </form>
        )}
        {canRefund && (
          <form action={refundOrder}>
            <input type="hidden" name="id" value={o.id} />
            <button className="rounded-xl bg-red-500 px-4 py-2 text-sm font-bold text-white">Refund customer</button>
          </form>
        )}
        {reload && <Link href={`/order/${o.id}`} className="rounded-xl bg-navy/5 px-4 py-2 text-sm font-bold">Customer view</Link>}
      </div>
      {o.status === "review" && (
        <p className="mt-3 text-xs text-amber-700">
          ZReload didn&apos;t give a clear answer. Check this reference in the ZReload portal first. Retry reuses the same reference, so ZReload rejects it (903) if it already has it.
        </p>
      )}
    </details>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-navy/50">{k}:</dt>
      <dd className="break-all font-medium">{v}</dd>
    </div>
  );
}

function Stat({ label, value, warn, href }: { label: string; value: string; warn?: boolean; href?: string }) {
  const inner = (
    <div className={`rounded-2xl p-4 shadow-card ring-1 ${warn ? "bg-amber-50 ring-amber-300" : "bg-white ring-navy/5"}`}>
      <p className="text-xs font-semibold text-navy/50">{label}</p>
      <p className="mt-1 text-xl font-extrabold">{value}</p>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

function Login({ error }: { error?: string }) {
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-extrabold">Admin sign in</h1>
      <form action={login} className="mt-5 space-y-3">
        <input
          type="password"
          name="password"
          required
          autoComplete="current-password"
          placeholder="Password"
          className="w-full rounded-2xl border border-navy/10 bg-white px-4 py-3.5"
        />
        {error && <p className="text-sm text-red-500">{error === "locked" ? "Too many attempts. Try again in 15 minutes." : "Wrong password."}</p>}
        <button className="w-full rounded-2xl bg-navy py-3.5 font-bold text-white">Sign in</button>
      </form>
    </div>
  );
}
