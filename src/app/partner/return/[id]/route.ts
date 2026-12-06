import { NextResponse } from "next/server";
import { env } from "@/lib/server/env";
import { confirmFromCheckout } from "@/lib/server/fulfil";
import { getOrder } from "@/lib/server/orders";
import { partnerStatus } from "@/lib/server/partners";
import { clientIp, rateLimit } from "@/lib/server/ratelimit";

/**
 * Payments.lk sends a partner's player here after the card page. Confirm the checkout,
 * then send the player back to the partner's returnUrl with the order number and our status.
 * The partner must not trust these query values: it reads the status with a signed GET.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const home = NextResponse.redirect(env.siteUrl, 303);
  if (!rateLimit(`partner-return:${clientIp(req)}`, 30, 60_000) || !/^MMP[2-9A-HJ-NP-Z]{10}$/.test(id)) return home;

  let order = await getOrder(id);
  if (order?.kind !== "partner_deposit" || !order.partner_return_url) return home;

  // Read the checkout we stored, not the one in the URL.
  if (order.checkout_id) order = (await confirmFromCheckout(id, order.checkout_id)) ?? order;

  const back = new URL(order.partner_return_url!);
  back.searchParams.set("orderNo", order.partner_ref ?? "");
  back.searchParams.set("status", partnerStatus(order));
  return NextResponse.redirect(back, 303);
}
