import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { PROVIDERS, getCategory, getProvider } from "@/lib/providers";
import { PayForm } from "@/components/PayForm";
import { BrandMark } from "@/components/ProviderTile";
import { serviceFee } from "@/lib/server/fee";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ key: string }>; searchParams: Promise<{ number?: string; amount?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getProvider((await params).key);
  return p ? { title: `Pay ${p.name}`, description: `Pay ${p.name} online in seconds with My Miracle Pay.` } : {};
}

export default async function ProviderPage({ params, searchParams }: Props) {
  const { key } = await params;
  const { number, amount } = await searchParams;
  const p = getProvider(key);
  if (!p) notFound();
  const cat = getCategory(p.category);
  const siblings = PROVIDERS.filter((x) => x.brand === p.brand && x.category === p.category && x.key !== p.key);
  const amt = Number(amount);

  return (
    <div className="mx-auto max-w-xl px-4 py-5 md:py-10">
      <Link href={`/pay?c=${p.category}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy/60 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> {cat.label}
      </Link>

      <div className="mt-4 overflow-hidden rounded-[1.75rem] bg-white shadow-card ring-1 ring-navy/5">
        <div className="bg-hero relative flex items-center gap-4 p-5 text-white">
          <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
          <BrandMark brand={p.brand} size="lg" />
          <div className="relative min-w-0">
            <h1 className="text-xl font-extrabold leading-tight">{p.short}</h1>
            <p className="text-sm text-white/70">{p.plan ? `${p.plan} · ` : ""}{p.name}</p>
          </div>
        </div>

        {siblings.length > 0 && (
          <div className="flex gap-2 px-5 pt-4">
            {[p, ...siblings]
              .sort((a, b) => (a.plan ?? "").localeCompare(b.plan ?? ""))
              .map((s) => (
                <Link
                  key={s.key}
                  href={`/pay/${s.key}`}
                  replace
                  className={`flex-1 rounded-xl py-2 text-center text-sm font-bold ${
                    s.key === p.key ? "bg-navy text-white" : "bg-navy/5 text-navy/60 hover:text-navy"
                  }`}
                >
                  {s.plan ?? s.short}
                </Link>
              ))}
          </div>
        )}

        <div className="p-5">
          <PayForm
            key={p.key}
            mode="provider"
            providerKey={p.key}
            initialNumber={number ?? ""}
            initialAmount={Number.isInteger(amt) && amt > 0 ? amt : undefined}
            serviceFee={serviceFee()}
          />
        </div>
      </div>

      <p className="mt-4 flex gap-2 rounded-2xl bg-white/70 p-4 text-xs leading-relaxed text-navy/60 ring-1 ring-navy/5">
        <Info className="h-4 w-4 shrink-0 text-lime-600" />
        Please double-check the number before paying. Payments sent to a wrong number can&apos;t always be reversed.
      </p>
    </div>
  );
}
