import { NextResponse } from "next/server";
import { confirmFromCheckout, fulfil } from "@/lib/server/fulfil";
import { getPartnerOrder } from "@/lib/server/orders";
import { partnerDeposit, verifyPartnerRequest } from "@/lib/server/partners";

/**
 * GET /api/partner/v1/deposits/:orderNo  (signed, see partners.ts)
 * The deposit's status, read fresh from Payments.lk while it is still unpaid.
 * Credit the player only on status SUCCESS, and only for this response's amount.
 */
export async function GET(req: Request, { params }: { params: Promise<{ orderNo: string }> }) {
  const p = verifyPartnerRequest(req, "");
  if (!p) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Bad or missing signature" } }, { status: 401 });

  const { orderNo } = await params;
  let order = await getPartnerOrder(p.id, orderNo);
  if (!order) return NextResponse.json({ error: { code: "NOT_FOUND", message: "No such deposit" } }, { status: 404 });

  if ((order.status === "pending" || order.status === "canceled") && order.checkout_id) {
    order = (await confirmFromCheckout(order.id, order.checkout_id)) ?? order;
  } else if (order.status === "paid") {
    order = (await fulfil(order.id)) ?? order; // paid but not yet marked completed, e.g. after a restart
  }
  return NextResponse.json(partnerDeposit(order), { headers: { "Cache-Control": "no-store" } });
}
