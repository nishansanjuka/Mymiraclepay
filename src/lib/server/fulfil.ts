import "server-only";
import type { Payment } from "@payments-lk/node";
import { lk } from "./paymentslk";
import {
  claimForFulfilment,
  getOrder,
  markCanceled,
  markPaid,
  recordFulfilment,
  type Order,
  type OrderStatus,
} from "./orders";
import { sendRecharge, type ZreloadOutcome } from "./zreload";

const OUTCOME_STATUS: Record<ZreloadOutcome, OrderStatus> = {
  success: "completed",
  submitted: "submitted",
  duplicate: "review",
  rejected: "failed",
  unknown: "review",
};

/** A payment counts for an order only if it names the order, succeeded, and is for the full amount. */
function paymentMatches(order: Order, payment: Payment): boolean {
  return (
    payment.reference === order.id &&
    payment.status === "succeeded" &&
    payment.amountCents === order.total_cents &&
    payment.currency === "LKR"
  );
}

/** Called from the signed webhook. Safe to run any number of times. */
export async function handleSucceededPayment(payment: Payment): Promise<void> {
  if (!payment.reference) return;
  const order = getOrder(payment.reference);
  if (!order) return;
  if (!paymentMatches(order, payment)) {
    console.warn(`[payments] payment ${payment.id} does not match order ${order.id}`);
    return;
  }
  markPaid(order.id, payment.id);
  await fulfil(order.id);
}

/**
 * Called when the customer returns from the hosted checkout with ?checkout=<id>.
 * The URL proves nothing, so read the checkout from Payments.lk.
 */
export async function confirmFromCheckout(orderId: string, checkoutId: string): Promise<Order | undefined> {
  const order = getOrder(orderId);
  if (!order) return undefined;
  if (order.status !== "pending" && order.status !== "canceled") {
    // Already paid. If it's still waiting to be sent (e.g. the server restarted), send it.
    if (order.status === "paid") await fulfil(order.id);
    return getOrder(orderId);
  }
  if (order.checkout_id && order.checkout_id !== checkoutId) return order;

  const checkout = await lk().checkouts.retrieve(checkoutId).catch((e) => {
    console.error("[payments] retrieve failed", e);
    return null;
  });
  if (!checkout) return order;

  if (paymentMatches(order, checkout.payment)) {
    markPaid(order.id, checkout.payment.id);
    await fulfil(order.id);
  } else if (
    checkout.payment.reference === order.id &&
    (checkout.status === "expired" || checkout.status === "canceled" || checkout.payment.status === "failed")
  ) {
    markCanceled(order.id);
  }
  return getOrder(orderId);
}

/**
 * Send the reload / bill payment through ZReload. Only one caller can claim an order,
 * so a reload is never sent twice by the webhook and return page racing each other.
 */
export async function fulfil(orderId: string, opts: { from?: OrderStatus[] } = {}): Promise<Order | undefined> {
  const prev = getOrder(orderId);
  if (!prev) return undefined;
  const claimed = claimForFulfilment(orderId, opts.from ?? ["paid"]);
  if (!claimed) return getOrder(orderId);

  // A "review" order may already have reached ZReload: reuse its reference so ZReload's
  // duplicate-reference check (903) protects the customer from a double reload.
  // A definite failure sent nothing, so the retry gets a fresh reference.
  const merchantRef =
    prev.status === "review" && prev.zreload_ref
      ? prev.zreload_ref
      : claimed.attempts <= 1
        ? claimed.id
        : `${claimed.id}R${claimed.attempts}`;

  const result = await sendRecharge({
    number: claimed.account_number,
    providerCode: claimed.provider_code,
    amount: Math.round(claimed.amount_cents / 100),
    merchantRef,
    refMobileNumber: claimed.customer_mobile,
  });

  // 903 on a review retry means ZReload already holds the first request: it stays in review
  // until someone confirms the result in the ZReload portal.
  const status = OUTCOME_STATUS[result.outcome];

  recordFulfilment(orderId, { status, ref: merchantRef, code: result.code, message: result.message, raw: result.raw });
  console.info(`[zreload] ${orderId} ref=${merchantRef} code=${result.code} -> ${status}`);
  return getOrder(orderId);
}
