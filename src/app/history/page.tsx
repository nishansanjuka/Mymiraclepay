import type { Metadata } from "next";
import { HistoryList } from "@/components/HistoryList";

export const metadata: Metadata = { title: "My payments", robots: { index: false } };

export default function HistoryPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-6 md:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">My payments</h1>
      <p className="mb-5 mt-1 text-sm text-navy/60">Tap one to see its receipt, or the arrow to pay again.</p>
      <HistoryList />
    </div>
  );
}
