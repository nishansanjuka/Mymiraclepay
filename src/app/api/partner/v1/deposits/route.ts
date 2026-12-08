import { NextResponse } from "next/server";
import { env } from "@/lib/server/env";
import {
  createOrder,
  getPartnerOrder,
  setCheckout,
  type Order,
} from "@/lib/server/orders";
import {
  partnerDeposit,
  verifyPartnerRequest,
  type Partner,
} from "@/lib/server/partners";
import { lk } from "@/lib/server/paymentslk";
import { normalizeMobile, isValidMobile } from "@/lib/providers";

/**
 * POST /api/partner/v1/deposits  (signed, see partners.ts)
 * Opens a wallet top-up for one of the partner's players and returns the card page to send them to.
 *
 * Body: { orderNo, playerId, amount (LKR, at most 2 decimals), currency: "LKR", returnUrl, payer?: { name?, email?, mobile? } }
 * Repeating the same orderNo returns the same deposit. The same orderNo with other details is a 409.
 */

type Body = {
  orderNo?: unknown;
  playerId?: unknown;
  amount?: unknown;
  currency?: unknown;
  returnUrl?: unknown;
  payer?: { name?: unknown; email?: unknown; mobile?: unknown } | null;
};

const fail = (status: number, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status });
const REF = /^[A-Za-z0-9_-]{4,64}$/;

export async function POST(req: Request) {
  const raw = await req.text();
  const p = verifyPartnerRequest(req, raw);
  if (!p) return fail(401, "UNAUTHORIZED", "Bad or missing signature");

  let body: Body;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "INVALID_JSON", "Body must be JSON");
  }

  const orderNo = String(body.orderNo ?? "");
  const playerId = String(body.playerId ?? "");
  const amount = Number(body.amount);
  const amountCents = Math.round(amount * 100);
  if (!REF.test(orderNo))
    return fail(
      400,
      "INVALID_ORDER_NO",
      "orderNo must be 4-64 letters, digits, _ or -",
    );
  if (!REF.test(playerId))
    return fail(
      400,
      "INVALID_PLAYER_ID",
      "playerId must be 4-64 letters, digits, _ or -",
    );
  if (body.currency !== "LKR")
    return fail(400, "UNSUPPORTED_CURRENCY", "Only LKR is supported");
  if (
    !Number.isFinite(amount) ||
    Math.abs(amount * 100 - amountCents) > 1e-6 ||
    amount < p.minLkr ||
    amount > p.maxLkr
  ) {
    return fail(
      400,
      "INVALID_AMOUNT",
      `amount must be LKR with at most 2 decimals, between ${p.minLkr} and ${p.maxLkr}`,
    );
  }
  let returnUrl: URL;
  try {
    returnUrl = new URL(String(body.returnUrl ?? ""));
    if (returnUrl.protocol !== "https:" && returnUrl.hostname !== "localhost")
      throw new Error();
  } catch {
    return fail(
      400,
      "INVALID_RETURN_URL",
      "returnUrl must be an https address",
    );
  }

  const name =
    typeof body.payer?.name === "string"
      ? body.payer.name.trim().slice(0, 80)
      : "";
  const emailIn =
    typeof body.payer?.email === "string"
      ? body.payer.email.trim().slice(0, 120)
      : "";
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailIn) ? emailIn : "";
  const mobileIn =
    typeof body.payer?.mobile === "string"
      ? normalizeMobile(body.payer.mobile)
      : "";
  const mobile = isValidMobile(mobileIn) ? mobileIn : "";

  let order = await getPartnerOrder(p.id, orderNo);
  if (
    order &&
    (order.account_number !== playerId || order.amount_cents !== amountCents)
  ) {
    return fail(
      409,
      "ORDER_NO_REUSED",
      "This orderNo already exists with a different player or amount",
    );
  }
  if (!order) {
    try {
      order = await createOrder({
        kind: "partner_deposit",
        provider_key: p.id,
        provider_code: p.id.toUpperCase(),
        provider_name: `${p.name} wallet top-up`,
        account_number: playerId,
        amount_cents: amountCents,
        fee_cents: 0,
        customer_mobile: mobile || null,
        customer_name: name || null,
        customer_email: email || null,
        partner: p.id,
        partner_ref: orderNo,
        partner_return_url: returnUrl.toString(),
      });
    } catch (e) {
      // Two identical opens at once: the unique index lets one in; answer the other with it.
      order = await getPartnerOrder(p.id, orderNo);
      if (!order) throw e;
    }
  }

  if (!order.checkout_url) {
    const opened = await openCheckout(order, p, { name, email, mobile });
    if (!opened)
      return fail(
        502,
        "CHECKOUT_UNAVAILABLE",
        "Couldn't open the card page. Try again.",
      );
    order = opened;
  }
  return NextResponse.json(partnerDeposit(order), {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}

async function openCheckout(
  order: Order,
  p: Partner,
  payer: { name: string; email: string; mobile: string },
) {
  try {
    const back = `${env.siteUrl}/p/return/${order.id}`;
    const checkout = await lk().checkouts.create(
      {
        amountCents: order.total_cents,
        description: `Reload - ${p.name}, ref ${order.partner_ref}`.slice(
          0,
          200,
        ),
        reference: order.id,
        successUrl: back,
        cancelUrl: back,
        ...(payer.email
          ? {
              customer: {
                name: payer.name || `${p.name} customer`,
                email: payer.email,
                ...(payer.mobile ? { phone: payer.mobile } : {}),
              },
            }
          : {}),
      },
      { idempotencyKey: `order-${order.id}` },
    );
    await setCheckout(order.id, checkout.id, checkout.url);
    return { ...order, checkout_id: checkout.id, checkout_url: checkout.url };
  } catch (e) {
    console.error(`[partner] ${p.id} checkout for ${order.id} failed`, e);
    return undefined;
  }
}
