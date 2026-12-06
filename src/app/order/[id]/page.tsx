import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOrder, publicOrder } from "@/lib/server/orders";
import { OrderStatusView } from "@/components/OrderStatusView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment status", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ checkout?: string; status?: string }> };

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { checkout, status } = await searchParams;
  const order = /^MMP[2-9A-Z]{10}$/.test(id) ? await getOrder(id) : undefined;
  if (!order || order.kind !== "reload") notFound();
  return <OrderStatusView initial={publicOrder(order)} checkoutId={checkout} returned={status} />;
}
