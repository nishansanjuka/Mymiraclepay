// Partner (etabets) deposit flow against an in-memory PostgreSQL. No real database, Payments.lk or etabets needed.
// Usage: pnpm test:partner
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "../src/lib/server/schema";

const SECRET = "test-secret-" + crypto.randomBytes(8).toString("hex");

// ---- fake etabets notify endpoint ----
const pings: { body: string; ok: boolean }[] = [];
const notifyServer = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const ts = String(req.headers["x-mmp-timestamp"]);
    const expected = crypto.createHmac("sha256", SECRET).update(`${ts}\nPOST\n/mmp/notify\n${body}`).digest("hex");
    const ok = req.headers["x-mmp-signature"] === expected && req.headers["x-mmp-partner"] === "mmp";
    pings.push({ body, ok });
    res.writeHead(ok ? 200 : 401).end();
  });
});
await new Promise<void>((r) => notifyServer.listen(0, r));
const notifyPort = (notifyServer.address() as AddressInfo).port;

Object.assign(process.env, {
  SITE_URL: "https://mmp.test",
  DATABASE_URL: "unused",
  ETABETS_API_SECRET: SECRET,
  ETABETS_NOTIFY_URL: `http://127.0.0.1:${notifyPort}/mmp/notify`,
  ZRELOAD_MOCK: "true",
  PAYMENTS_LK_SECRET_KEY: "sk_test_x",
  PAYMENTS_LK_WEBHOOK_SECRET: "whsec_x",
});

// ---- in-memory database ----
const pg = new PGlite();
const testDb = drizzle(pg, { schema });
await migrate(testDb, { migrationsFolder: "./drizzle" });
(globalThis as Record<string, unknown>).__mmpDb = testDb;

// ---- fake Payments.lk ----
type FakeCheckout = { id: string; url: string; status: string; amountCents: number; reference: string; paid: boolean };
const checkouts = new Map<string, FakeCheckout>();
let created = 0;
let lastSuccessUrl = "";
(globalThis as Record<string, unknown>).__mmpLk = {
  checkouts: {
    async create(p: { amountCents: number; reference: string; successUrl?: string }) {
      created++;
      lastSuccessUrl = p.successUrl ?? "";
      const c = { id: "co_" + crypto.randomBytes(4).toString("hex"), url: "", status: "open", amountCents: p.amountCents, reference: p.reference, paid: false };
      c.url = `https://pay.test/${c.id}`;
      checkouts.set(c.id, c);
      return { id: c.id, url: c.url, status: c.status };
    },
    async retrieve(id: string) {
      const c = checkouts.get(id)!;
      return {
        id: c.id,
        status: c.status,
        url: c.url,
        payment: { id: "pay_" + c.id, reference: c.reference, status: c.paid ? "succeeded" : "pending", amountCents: c.amountCents, currency: "LKR" },
      };
    },
  },
};

const { POST: openDeposit } = await import("../src/app/api/p/v1/deposits/route");
const { GET: readDeposit } = await import("../src/app/api/p/v1/deposits/[orderNo]/route");
const { GET: partnerReturn } = await import("../src/app/p/return/[id]/route");
const { POST: openDepositOldPath } = await import("../src/app/api/partner/v1/deposits/route");
const { GET: customerOrder } = await import("../src/app/api/orders/[id]/route");
const { handleSucceededPayment, handleFailedPayment } = await import("../src/lib/server/fulfil");
const { getOrder, createOrder } = await import("../src/lib/server/orders");
const { sendRecharge } = await import("../src/lib/server/zreload");

const BASE = "https://mmp.test";
function signed(method: string, path: string, body = "", opts: { secret?: string; ts?: number; partner?: string } = {}) {
  const ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  const sig = crypto.createHmac("sha256", opts.secret ?? SECRET).update(`${ts}\n${method}\n${path}\n${body}`).digest("hex");
  return new Request(BASE + path, {
    method,
    headers: { "x-mmp-partner": opts.partner ?? "etabets", "x-mmp-timestamp": ts, "x-mmp-signature": sig, "content-type": "application/json" },
    ...(method === "GET" ? {} : { body }),
  });
}
const open = (b: object, o?: Parameters<typeof signed>[3]) => openDeposit(signed("POST", "/api/p/v1/deposits", JSON.stringify(b), o));
const read = (orderNo: string) =>
  readDeposit(signed("GET", `/api/p/v1/deposits/${orderNo}`), { params: Promise.resolve({ orderNo }) });
const deposit = { orderNo: "ETB-1001", playerId: "user_abc123", amount: 2500, currency: "LKR", returnUrl: "https://app.etabets.com/mmp/return" };
const waitFor = async (f: () => boolean) => {
  for (let i = 0; i < 50 && !f(); i++) await new Promise((r) => setTimeout(r, 20));
};

let passed = 0;
async function test(name: string, fn: () => Promise<void>) {
  await fn();
  passed++;
  console.log("  ✔", name);
}

const { sign } = await import("../src/lib/server/partners");
await test("signature matches the vector etabets tests against (apps/api/test/mmp-gateway.mjs)", async () => {
  assert.equal(
    sign("shared-secret", "1767225600", "post", "/api/partner/v1/deposits", '{"orderNo":"ETB-1"}'),
    "8c63a2a5f265b5dcb0648e4801cac9defa89299497664051e5b5bf04bce45764",
  );
});

await test("rejects a bad signature, wrong partner and a stale timestamp", async () => {
  assert.equal((await open(deposit, { secret: "wrong" })).status, 401);
  assert.equal((await open(deposit, { partner: "someone" })).status, 401);
  assert.equal((await open(deposit, { ts: Math.floor(Date.now() / 1000) - 600 })).status, 401);
});

await test("validates the body", async () => {
  assert.equal((await open({ ...deposit, currency: "USD" })).status, 400);
  assert.equal((await open({ ...deposit, amount: 1000.555 })).status, 400);
  assert.equal((await open({ ...deposit, amount: "abc" })).status, 400);
  assert.equal((await open({ ...deposit, amount: 50 })).status, 400);
  assert.equal((await open({ ...deposit, returnUrl: "http://evil.test/x" })).status, 400);
  assert.equal((await open({ ...deposit, orderNo: "a b" })).status, 400);
});

let id = "";
await test("opens a deposit with a card page", async () => {
  const res = await open(deposit);
  assert.equal(res.status, 201);
  const d = await res.json();
  assert.equal(d.status, "PENDING");
  assert.equal(d.amount, 2500);
  assert.equal(d.currency, "LKR");
  assert.equal(d.orderNo, "ETB-1001");
  assert.match(d.paymentUrl, /^https:\/\/pay\.test\//);
  id = d.id;
  const o = await getOrder(id);
  assert.equal(o?.kind, "partner_deposit");
  assert.equal(o?.fee_cents, 0);
});

await test("the same orderNo returns the same deposit; changed details are refused", async () => {
  const again = await (await open(deposit)).json();
  assert.equal(again.id, id);
  assert.equal(created, 1, "no second checkout");
  assert.equal((await open({ ...deposit, amount: 3000 })).status, 409);
  assert.equal((await open({ ...deposit, playerId: "user_other1" })).status, 409);
});

await test("accepts cents", async () => {
  const d = await (await open({ ...deposit, orderNo: "ETB-CENTS", amount: 1000.5 })).json();
  assert.equal(d.amount, 1000.5);
  assert.equal((await getOrder(d.id))?.total_cents, 100050);
});

await test("two simultaneous opens make one order", async () => {
  const b = { ...deposit, orderNo: "ETB-RACE" };
  const [a, c] = await Promise.all([open(b), open(b)]);
  const [x, y] = [await a.json(), await c.json()];
  assert.equal(x.id, y.id);
});

await test("partner deposits are hidden from the customer order API", async () => {
  const res = await customerOrder(new Request(`${BASE}/api/orders/${id}`), { params: Promise.resolve({ id }) });
  assert.equal(res.status, 404);
});

await test("a declined card leaves it PENDING (the checkout can still be paid)", async () => {
  await handleFailedPayment({ reference: id } as never);
  assert.equal((await getOrder(id))?.status, "canceled");
  assert.equal((await (await read("ETB-1001")).json()).status, "PENDING");
});

await test("a webhook for the wrong amount does not pay it", async () => {
  await handleSucceededPayment({ id: "pay_x", reference: id, status: "succeeded", amountCents: 100, currency: "LKR" } as never);
  assert.equal((await getOrder(id))?.status, "canceled");
});

await test("paid → completed without ZReload, and etabets is pinged with a valid signature", async () => {
  const o = (await getOrder(id))!;
  checkouts.get(o.checkout_id!)!.paid = true;
  checkouts.get(o.checkout_id!)!.status = "completed";
  await handleSucceededPayment({ id: "pay_" + o.checkout_id, reference: id, status: "succeeded", amountCents: 250000, currency: "LKR" } as never);
  const done = (await getOrder(id))!;
  assert.equal(done.status, "completed");
  assert.equal(done.zreload_ref, null, "never sent to ZReload");
  assert.equal(pings.length, 1);
  assert.ok(pings[0].ok, "signature verifies");
  assert.deepEqual(JSON.parse(pings[0].body), { id, orderNo: "ETB-1001" });
  assert.ok(done.partner_notified_at);
  const d = await (await read("ETB-1001")).json();
  assert.equal(d.status, "SUCCESS");
  assert.equal(d.amount, 2500);
});

await test("a repeated webhook does not ping or change it again", async () => {
  const o = (await getOrder(id))!;
  await handleSucceededPayment({ id: o.payment_id!, reference: id, status: "succeeded", amountCents: 250000, currency: "LKR" } as never);
  assert.equal(pings.length, 1);
  assert.equal((await getOrder(id))?.attempts, 1);
});

await test("status read confirms a paid checkout even if the webhook never came", async () => {
  const d0 = await (await open({ ...deposit, orderNo: "ETB-NOHOOK" })).json();
  const o = (await getOrder(d0.id))!;
  checkouts.get(o.checkout_id!)!.paid = true;
  const d = await (await read("ETB-NOHOOK")).json();
  assert.equal(d.status, "SUCCESS");
  await waitFor(() => pings.length === 2);
  assert.equal(pings.length, 2);
});

await test("an expired checkout is FAILED and final", async () => {
  const d0 = await (await open({ ...deposit, orderNo: "ETB-EXPIRE" })).json();
  const o = (await getOrder(d0.id))!;
  checkouts.get(o.checkout_id!)!.status = "expired";
  assert.equal((await (await read("ETB-EXPIRE")).json()).status, "FAILED");
  assert.equal((await getOrder(d0.id))?.status, "expired");
  // A late success can no longer pay it.
  await handleSucceededPayment({ id: "pay_late", reference: d0.id, status: "succeeded", amountCents: 250000, currency: "LKR" } as never);
  assert.equal((await getOrder(d0.id))?.status, "expired");
});

await test("the return page sends the player back to etabets with orderNo and status", async () => {
  const res = await partnerReturn(new Request(`${BASE}/p/return/${id}?checkout=co_fake`), { params: Promise.resolve({ id }) });
  assert.equal(res.status, 303);
  const to = new URL(res.headers.get("location")!);
  assert.equal(to.origin + to.pathname, "https://app.etabets.com/mmp/return");
  assert.equal(to.searchParams.get("orderNo"), "ETB-1001");
  assert.equal(to.searchParams.get("status"), "SUCCESS");
});

await test("unknown orderNo is 404", async () => {
  assert.equal((await read("ETB-NOPE")).status, 404);
});

await test("normal reloads still go through ZReload (mock)", async () => {
  const r = await createOrder({
    provider_key: "dialog",
    provider_code: "DLG",
    provider_name: "Dialog",
    account_number: "0771234567",
    amount_cents: 10000,
    fee_cents: 0,
    customer_mobile: "0771234567",
  });
  await handleSucceededPayment({ id: "pay_r", reference: r.id, status: "succeeded", amountCents: 10000, currency: "LKR" } as never);
  const done = (await getOrder(r.id))!;
  assert.equal(done.status, "completed");
  assert.equal(done.zreload_ref, r.id);
  assert.equal(done.zreload_code, 101);
});

await test("a Payments.lk test key never sends a real reload, even with ZRELOAD_MOCK=false", async () => {
  const realFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = (async () => {
    called = true;
    throw new Error("ZReload must not be called");
  }) as typeof fetch;
  process.env.ZRELOAD_MOCK = "false";
  process.env.ZRELOAD_USERNAME = "u";
  process.env.ZRELOAD_API_KEY = "k";
  try {
    const r = await sendRecharge({ number: "0771234567", providerCode: "DLG", amount: 100, merchantRef: "MMP-SANDBOX", refMobileNumber: "0771234567" });
    assert.equal(r.outcome, "success");
    assert.match(r.message, /sandbox/);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = realFetch;
    process.env.ZRELOAD_MOCK = "true";
  }
});

await test("checkout sends the player back through /p/return", async () => {
  const r = await open({ ...deposit, orderNo: "ETB-PATH-1" });
  assert.equal(r.status, 201);
  assert.match(lastSuccessUrl, /^https:\/\/mmp\.test\/p\/return\/MMP[2-9A-HJ-NP-Z]{10}$/);
});

await test("the old /api/partner/v1 path still works while etabets moves over", async () => {
  const body = JSON.stringify({ ...deposit, orderNo: "ETB-OLD-PATH" });
  assert.equal((await openDepositOldPath(signed("POST", "/api/partner/v1/deposits", body))).status, 201);
});

notifyServer.close();
await pg.close();
console.log(`\n${passed} passed`);
