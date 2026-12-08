import "server-only";
import crypto from "node:crypto";
import { env } from "./env";
import { markPartnerNotified, type Order } from "./orders";

/**
 * Partners are other systems of ours that take card payments through this site, for example
 * etabets wallet top-ups. A partner deposit is paid like any order but is never sent to ZReload:
 * the partner credits its own wallet after reading the order's status from us.
 *
 * Every request in both directions is signed with the partner's shared secret:
 *   x-mmp-partner:   partner id ("etabets")
 *   x-mmp-timestamp: unix seconds
 *   x-mmp-signature: hex HMAC-SHA256(secret, `${timestamp}\n${METHOD}\n${path}\n${body}`)
 * path is the URL path without the query string; body is the exact raw body ("" for GET).
 */

export interface Partner {
  id: string;
  name: string;
  secret: string;
  notifyUrl: string;
  minLkr: number;
  maxLkr: number;
}

export const SIGNATURE_WINDOW_SECONDS = 300;

export function partner(id: string): Partner | undefined {
  if (id === "etabets" && env.etabetsApiSecret) {
    return {
      id,
      name: "Mymiraclepay",
      secret: env.etabetsApiSecret,
      notifyUrl: env.etabetsNotifyUrl,
      minLkr: env.etabetsMinLkr,
      maxLkr: env.etabetsMaxLkr,
    };
  }
  return undefined;
}

export function sign(secret: string, timestamp: string, method: string, path: string, body: string): string {
  return crypto.createHmac("sha256", secret).update(`${timestamp}\n${method.toUpperCase()}\n${path}\n${body}`).digest("hex");
}

/** The partner a request is signed by, or undefined. Reads nothing but headers: pass the raw body you already read. */
export function verifyPartnerRequest(req: Request, rawBody: string): Partner | undefined {
  const p = partner(req.headers.get("x-mmp-partner") ?? "");
  const ts = req.headers.get("x-mmp-timestamp") ?? "";
  const sig = req.headers.get("x-mmp-signature") ?? "";
  if (!p || !/^\d{9,11}$/.test(ts) || !/^[0-9a-f]{64}$/.test(sig)) return undefined;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > SIGNATURE_WINDOW_SECONDS) return undefined;
  const expected = sign(p.secret, ts, req.method, new URL(req.url).pathname, rawBody);
  return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(sig, "hex")) ? p : undefined;
}

/** What a partner sees of its deposit. SUCCESS means the full amount was paid and may be credited. */
export function partnerDeposit(o: Order) {
  return {
    id: o.id,
    orderNo: o.partner_ref,
    playerId: o.account_number,
    status: partnerStatus(o),
    amount: o.amount_cents / 100,
    currency: "LKR",
    paymentUrl: o.checkout_url,
    paymentId: o.payment_id,
    createdAt: o.created_at,
    paidAt: o.paid_at,
  };
}

/** Only "expired" is a failure: a "canceled" checkout can still be paid after a declined card. */
export function partnerStatus(o: Order): "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED" {
  switch (o.status) {
    case "paid":
    case "processing":
    case "completed":
      return "SUCCESS";
    case "expired":
      return "FAILED";
    case "refunded":
      return "REFUNDED";
    default:
      return "PENDING";
  }
}

/**
 * Tell the partner its deposit changed. Only a ping: the partner must read the status back
 * with a signed GET before crediting. Failures are logged, never thrown; the partner also polls.
 */
export async function notifyPartner(o: Order): Promise<void> {
  const p = o.partner ? partner(o.partner) : undefined;
  if (!p?.notifyUrl || !o.partner_ref) return;
  const body = JSON.stringify({ id: o.id, orderNo: o.partner_ref });
  const ts = String(Math.floor(Date.now() / 1000));
  const url = new URL(p.notifyUrl);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mmp-partner": "mmp",
        "x-mmp-timestamp": ts,
        "x-mmp-signature": sign(p.secret, ts, "POST", url.pathname, body),
      },
      body,
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (res.ok) await markPartnerNotified(o.id);
    else console.warn(`[partner] ${p.id} notify for ${o.id} answered ${res.status}`);
  } catch (e) {
    console.warn(`[partner] ${p.id} notify for ${o.id} failed: ${(e as Error).message}`);
  }
}
