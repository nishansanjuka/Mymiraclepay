import Link from "next/link";
import { ArrowRight, BadgeCheck, Clock3, Headphones, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { PayForm } from "@/components/PayForm";
import { BrandMark } from "@/components/ProviderTile";
import { CategoryIcon } from "@/components/CategoryIcon";
import { CATEGORIES, PROVIDERS, getProvider, providersIn } from "@/lib/providers";
import { serviceFee } from "@/lib/server/fee";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

const POPULAR = ["ceb", "water", "slt-fiber", "dialog-tv-prepaid", "ezcash", "pickme-driver", "leco", "peo-tv"];

export default function Home() {
  const fee = serviceFee();
  return (
    <>
      {/* ---------- Hero with quick reload ---------- */}
      <section className="bg-hero relative overflow-hidden text-white">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="pointer-events-none absolute -right-24 top-10 h-72 w-72 animate-float rounded-full bg-lime/30 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 pb-14 pt-8 md:grid-cols-[1.1fr_1fr] md:items-center md:gap-12 md:pb-24 md:pt-16">
          <div>
            <p className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold text-lime-300">
              <Sparkles className="h-3.5 w-3.5" /> {PROVIDERS.length}+ services · Sri Lanka
            </p>
            <h1 className="mt-4 text-[2.1rem] font-extrabold leading-[1.1] tracking-tight sm:text-5xl md:text-6xl">
              Reload & pay bills <span className="text-gradient">in seconds.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base text-white/75 md:text-lg">
              Mobile reloads, electricity, water, internet, TV and more. One simple place, no account needed.
            </p>
            <ul className="mt-6 hidden gap-3 text-sm text-white/85 sm:flex sm:flex-wrap">
              {[
                { Icon: Zap, t: "Instant" },
                { Icon: ShieldCheck, t: "Secure card payments" },
                { Icon: Clock3, t: "24/7" },
              ].map(({ Icon, t }) => (
                <li key={t} className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5">
                  <Icon className="h-4 w-4 text-lime" /> {t}
                </li>
              ))}
            </ul>
          </div>

          <div id="reload" className="relative">
            <div className="absolute -inset-1 rounded-[2rem] bg-gradient-to-br from-lime/60 via-white/10 to-transparent opacity-70 blur" aria-hidden />
            <div className="relative rounded-[1.75rem] bg-white p-5 text-navy shadow-2xl sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-extrabold">Mobile reload</h2>
                <span className="rounded-full bg-lime/20 px-2.5 py-1 text-xs font-bold text-lime-600">Fast</span>
              </div>
              <PayForm mode="quick" serviceFee={fee} />
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Categories ---------- */}
      <section className="mx-auto max-w-6xl px-4 pt-10 md:pt-16">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight md:text-3xl">Pay a bill</h2>
            <p className="mt-1 text-navy/60">Pick what you want to pay.</p>
          </div>
          <Link href="/pay" className="hidden items-center gap-1 text-sm font-bold text-lime-600 hover:underline sm:inline-flex">
            All services <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-6">
          {CATEGORIES.map((c) => (
            <Link
              key={c.id}
              href={`/pay?c=${c.id}`}
              className="group relative overflow-hidden rounded-3xl bg-white p-4 shadow-card ring-1 ring-navy/5 transition hover:-translate-y-0.5 hover:ring-lime"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy text-lime transition group-hover:bg-lime group-hover:text-navy">
                <CategoryIcon id={c.id} className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-bold leading-tight">{c.label}</p>
              <p className="mt-0.5 hidden text-xs text-navy/50 sm:block">{c.description}</p>
              <p className="mt-0.5 text-xs text-navy/45 sm:hidden">{providersIn(c.id).length} services</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- Popular ---------- */}
      <section className="mx-auto max-w-6xl px-4 pt-10">
        <h2 className="text-lg font-extrabold">Popular</h2>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 pb-2 md:grid md:grid-cols-4 md:overflow-visible">
          {POPULAR.map((k) => {
            const p = getProvider(k)!;
            return (
              <Link
                key={k}
                href={`/pay/${k}`}
                className="flex w-56 shrink-0 items-center gap-3 rounded-2xl bg-white p-3 shadow-card ring-1 ring-navy/5 transition hover:ring-lime md:w-auto"
              >
                <BrandMark brand={p.brand} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{p.short}</p>
                  <p className="truncate text-xs text-navy/50">{p.plan ?? p.name}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="mx-auto max-w-6xl px-4 pt-14">
        <div className="rounded-[2rem] bg-navy p-6 text-white md:p-10">
          <h2 className="text-2xl font-extrabold md:text-3xl">
            Done in <span className="text-gradient">3 easy steps</span>
          </h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              { t: "Choose & enter", d: "Pick the service and type your number or account number." },
              { t: "Pay securely", d: "Pay by card on a secure payment page." },
              { t: "Done!", d: "Your reload or bill payment is sent right away. Keep the receipt." },
            ].map((s, i) => (
              <li key={s.t} className="glass flex gap-4 rounded-2xl p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime text-lg font-extrabold text-navy">
                  {i + 1}
                </span>
                <div>
                  <p className="font-bold">{s.t}</p>
                  <p className="mt-1 text-sm text-white/70">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Why ---------- */}
      <section className="mx-auto max-w-6xl px-4 pt-14">
        <h2 className="text-2xl font-extrabold md:text-3xl">Why My Miracle Pay?</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { Icon: Zap, t: "Fast", d: "Most reloads arrive within seconds." },
            { Icon: ShieldCheck, t: "Secure", d: "Card details are handled by a secure payment gateway, never stored by us." },
            { Icon: BadgeCheck, t: "Every provider", d: "Dialog, Mobitel, Hutch, Airtel, CEB, LECO, Water, SLT and more." },
            { Icon: Headphones, t: "Real support", d: `Call us on ${SITE.phone} if anything goes wrong.` },
          ].map(({ Icon, t, d }) => (
            <div key={t} className="rounded-3xl bg-white p-5 shadow-card ring-1 ring-navy/5">
              <Icon className="h-6 w-6 text-lime-600" />
              <p className="mt-3 font-bold">{t}</p>
              <p className="mt-1 text-sm text-navy/60">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
