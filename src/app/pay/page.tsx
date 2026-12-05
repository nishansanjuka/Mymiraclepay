import type { Metadata } from "next";
import { ServiceBrowser } from "@/components/ServiceBrowser";
import { CATEGORIES, type CategoryId } from "@/lib/providers";

export const metadata: Metadata = {
  title: "Pay bills & reload",
  description: "Choose from mobile reloads, electricity, water, internet, TV, wallets and driver payments.",
};

export default async function PayPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const initial = CATEGORIES.some((x) => x.id === c) ? (c as CategoryId) : undefined;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight md:text-4xl">What would you like to pay?</h1>
      <p className="mb-5 mt-1 text-navy/60">Tap a service to continue.</p>
      <ServiceBrowser key={initial ?? "all"} initialCategory={initial} />
    </div>
  );
}
