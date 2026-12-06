import "server-only";
import type { Payment } from "@payments-lk/node";
import { lk } from "./paymentslk";
import {
  claimForFulfilment,
  getOrder,
  markCanceled,
  markExpired,
  markPaid,
  recordFulfilment,
  type Order,
  type OrderStatus,
} from "./orders";
import { notifyPartner } from "./partners";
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
  const order = await getOrder(payment.reference);
  if (!order) return;
  if (!paymentMatches(order, payment)) {
    console.warn(`[payments] payment ${payment.id} does not match order ${order.id}`);
    return;
  }
  await markPaid(order.id, payment.id);
  await fulfil(order.id);
}

/** Called from the signed webhook when a card attempt fails. The checkout may still be paid later. */
export async function handleFailedPayment(payment: Payment): Promise<void> {
  const ref = payment.reference;
  if (ref && (await getOrder(ref))) await markCanceled(ref);
}

/**
 * Read the order's checkout from Payments.lk and record what it says: paid (then fulfil),
 * or, for a partner deposit, expired. Used by the return page and by partner status reads.
 * The URL proves nothing, so the checkout is always read from Payments.lk.
 */
export async function confirmFromCheckout(orderId: string, checkoutId: string): Promise<Order | undefined> {
  const order = await getOrder(orderId);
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
    await markPaid(order.id, checkout.payment.id);
    await fulfil(order.id);
  } else if (checkout.payment.reference === order.id) {
    const closed = checkout.status === "expired" || checkout.status === "canceled";
    if (closed && order.kind === "partner_deposit") {
      // The checkout can never be paid now. The partner needs a final answer to close its order.
      await markExpired(order.id);
      const expired = await getOrder(order.id);
      if (expired) await notifyPartner(expired);
    } else if (closed || checkout.payment.status === "failed") {
      await markCanceled(order.id);
    }
  }
  return getOrder(orderId);
}

/**
 * Send the reload / bill payment through ZReload. Only one caller can claim an order,
 * so a reload is never sent twice by the webhook and return page racing each other.
 * A partner deposit is complete once paid: it is never sent to ZReload, the partner is told instead.
 */
export async function fulfil(orderId: string, opts: { from?: OrderStatus[] } = {}): Promise<Order | undefined> {
  const prev = await getOrder(orderId);
  if (!prev) return undefined;

  if (prev.kind === "partner_deposit") {
    const claimed = await claimForFulfilment(orderId, ["paid"]);
    if (claimed) {
      await recordFulfilment(orderId, {
        status: "completed",
        ref: null,
        code: null,
        message: `Paid. ${claimed.partner} credits its own wallet.`,
        raw: "",
      });
      console.info(`[partner] ${orderId} ${claimed.partner}:${claimed.partner_ref} paid -> completed`);
    }
    const done = await getOrder(orderId);
    // Notify on every call until the partner has acknowledged once: covers a partner that was down.
    if (done?.status === "completed" && !done.partner_notified_at) await notifyPartner(done);
    return getOrder(orderId);
  }

  const claimed = await claimForFulfilment(orderId, opts.from ?? ["paid"]);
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
    refMobileNumber: claimed.customer_mobile ?? "",
  });

  // 903 on a review retry means ZReload already holds the first request: it stays in review
  // until someone confirms the result in the ZReload portal.
  const status = OUTCOME_STATUS[result.outcome];

  await recordFulfilment(orderId, { status, ref: merchantRef, code: result.code, message: result.message, raw: result.raw });
  console.info(`[zreload] ${orderId} ref=${merchantRef} code=${result.code} -> ${status}`);
  return getOrder(orderId);
}
