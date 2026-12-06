import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { getOrder } from "@/lib/server/orders";

export const metadata: Metadata = { title: "Track a payment" };

async function find(formData: FormData) {
  "use server";
  const id = String(formData.get("id") ?? "").trim().toUpperCase().replace(/[\s-]/g, "");
  if (/^MMP[2-9A-Z]{10}$/.test(id) && (await getOrder(id))?.kind === "reload") redirect(`/order/${id}`);
  redirect(`/track?notfound=1&id=${encodeURIComponent(id)}`);
}

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ notfound?: string; id?: string }> }) {
  const { notfound, id } = await searchParams;
  return (
    <div className="mx-auto max-w-lg px-4 py-8 md:py-14">
      <div className="bg-hero relative overflow-hidden rounded-[2rem] p-6 text-white">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime text-navy">
            <Search className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold">Track a payment</h1>
          <p className="mt-1 text-sm text-white/70">Enter the reference from your receipt. It starts with MMP.</p>
          <form action={find} className="mt-5 space-y-3">
            <input
              name="id"
              defaultValue={id}
              required
              autoCapitalize="characters"
              placeholder="MMPXXXXXXXXXX"
              aria-label="Payment reference"
              className="w-full rounded-2xl border border-white/15 bg-white px-4 py-3.5 font-mono text-lg font-bold uppercase tracking-wider text-navy outline-none placeholder:text-navy/30 focus:ring-4 focus:ring-lime/40"
            />
            {notfound && <p className="text-sm font-semibold text-red-300">We couldn&apos;t find that reference. Please check and try again.</p>}
            <button className="w-full rounded-2xl bg-lime py-3.5 font-extrabold text-navy shadow-glow">Check status</button>
          </form>
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-navy/55">
        Paid on this phone? See <a href="/history" className="font-bold text-lime-600 underline">My payments</a>.
      </p>
    </div>
  );
}
