"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import { CATEGORIES, PROVIDERS, type CategoryId } from "@/lib/providers";
import { BrandMark } from "./ProviderTile";
import { CategoryIcon } from "./CategoryIcon";

export function ServiceBrowser({ initialCategory }: { initialCategory?: CategoryId }) {
  const [cat, setCat] = useState<CategoryId | "all">(initialCategory ?? "all");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return PROVIDERS.filter(
      (p) =>
        (s ? true : cat === "all" || p.category === cat) &&
        (!s || p.name.toLowerCase().includes(s) || p.short.toLowerCase().includes(s) || p.code.toLowerCase().includes(s)),
    );
  }, [cat, q]);

  const groups = CATEGORIES.map((c) => ({ c, items: list.filter((p) => p.category === c.id) })).filter((g) => g.items.length);

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-navy/40" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search e.g. Dialog, CEB, Fiber"
          aria-label="Search services"
          className="w-full rounded-2xl border border-navy/10 bg-white py-3.5 pl-12 pr-10 text-base font-medium shadow-card outline-none focus:border-lime focus:ring-4 focus:ring-lime/25"
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-navy/40 hover:bg-navy/5">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="no-scrollbar sticky top-16 z-30 -mx-4 mt-4 flex gap-2 overflow-x-auto bg-mist/90 px-4 py-2 backdrop-blur" role="tablist">
        {[{ id: "all" as const, label: "All" }, ...CATEGORIES].map((c) => {
          const active = cat === c.id && !q;
          return (
            <button
              key={c.id}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setCat(c.id);
                setQ("");
              }}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${
                active ? "bg-navy text-white shadow" : "bg-white text-navy/70 ring-1 ring-navy/10 hover:text-navy"
              }`}
            >
              {c.id !== "all" && <CategoryIcon id={c.id} className={`h-4 w-4 ${active ? "text-lime" : ""}`} />}
              {c.label}
            </button>
          );
        })}
      </div>

      {groups.length === 0 && <p className="mt-10 text-center text-navy/50">No service matches “{q}”.</p>}

      <div className="mt-4 space-y-8">
        {groups.map(({ c, items }) => (
          <section key={c.id}>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-navy/50">
              <CategoryIcon id={c.id} className="h-4 w-4" /> {c.label}
            </h2>
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p) => (
                <li key={p.key}>
                  <Link
                    href={`/pay/${p.key}`}
                    className="group flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card ring-1 ring-navy/5 transition hover:ring-lime active:scale-[0.99]"
                  >
                    <BrandMark brand={p.brand} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{p.short}</p>
                      <p className="truncate text-xs text-navy/50">{p.plan ? `${p.plan} · ` : ""}{p.name}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-navy/30 transition group-hover:translate-x-0.5 group-hover:text-lime-600" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
