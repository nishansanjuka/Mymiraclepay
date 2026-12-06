import { NextResponse } from "next/server";
import { getOrder, publicOrder } from "@/lib/server/orders";
import { confirmFromCheckout } from "@/lib/server/fulfil";
import { clientIp, rateLimit } from "@/lib/server/ratelimit";

const ID = /^MMP[2-9A-HJ-NP-Z]{10}$/;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!rateLimit(`order:${clientIp(req)}`, 120, 60_000)) return NextResponse.json({ error: "Slow down" }, { status: 429 });
  const order = ID.test(id) ? await getOrder(id) : undefined;
  if (!order || order.kind !== "reload") return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json(publicOrder(order), { headers: { "Cache-Control": "no-store" } });
}

/** The return page calls this with the checkout id Payments.lk added to the URL. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!rateLimit(`confirm:${clientIp(req)}`, 30, 60_000)) return NextResponse.json({ error: "Slow down" }, { status: 429 });
  if (!ID.test(id)) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const { checkoutId } = (await req.json().catch(() => ({}))) as { checkoutId?: unknown };
  let order = await getOrder(id);
  if (!order || order.kind !== "reload") return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (typeof checkoutId === "string" && /^[\w-]{4,100}$/.test(checkoutId)) {
    order = (await confirmFromCheckout(id, checkoutId)) ?? order;
  }
  return NextResponse.json(publicOrder(order), { headers: { "Cache-Control": "no-store" } });
}
