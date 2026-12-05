"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Clock, RotateCcw } from "lucide-react";
import { clearHistory, readHistory, type HistoryItem } from "@/lib/client/history";
import { getProvider } from "@/lib/providers";
import { formatDate, lkrWhole } from "@/lib/format";
import { BrandMark } from "./ProviderTile";

export function HistoryList() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only available after hydration
  useEffect(() => setItems(readHistory()), []);

  if (items === null) return <div className="h-40 animate-pulse rounded-3xl bg-white" />;
  if (items.length === 0)
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-card ring-1 ring-navy/5">
        <Clock className="mx-auto h-10 w-10 text-navy/25" />
        <p className="mt-3 font-bold">No payments yet</p>
        <p className="mt-1 text-sm text-navy/55">Payments you make on this device will show here.</p>
        <Link href="/pay" className="mt-5 inline-flex rounded-2xl bg-lime px-6 py-3 font-extrabold text-navy shadow-glow">
          Make a payment
        </Link>
      </div>
    );

  return (
    <div>
      <ul className="space-y-2.5">
        {items.map((h) => {
          const p = getProvider(h.providerKey);
          return (
            <li key={h.orderId} className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-card ring-1 ring-navy/5">
              <Link href={`/order/${h.orderId}`} className="flex min-w-0 flex-1 items-center gap-3">
                {p && <BrandMark brand={p.brand} />}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{p?.short ?? h.providerName} <span className="font-normal text-navy/50">· {h.number}</span></p>
                  <p className="truncate text-xs text-navy/50">{formatDate(h.createdAt)} · {lkrWhole(h.amount)}</p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-navy/30" />
              </Link>
              <Link
                href={`/pay/${h.providerKey}?number=${encodeURIComponent(h.number)}&amount=${h.amount}`}
                aria-label="Pay again"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime/20 text-lime-600"
              >
                <RotateCcw className="h-4 w-4" />
              </Link>
            </li>
          );
        })}
      </ul>
      <button
        onClick={() => {
          if (confirm("Clear the payment list on this device?")) {
            clearHistory();
            setItems([]);
          }
        }}
        className="mt-6 w-full text-center text-sm font-semibold text-navy/45 hover:text-navy"
      >
        Clear list on this device
      </button>
    </div>
  );
}
