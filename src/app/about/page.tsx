import type { Metadata } from "next";
import Link from "next/link";
import { Zap, ShieldCheck, Layers } from "lucide-react";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "About us" };

export default function AboutPage() {
  return (
    <div>
      <section className="bg-hero relative overflow-hidden text-white">
        <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-3xl px-4 py-14 md:py-20">
          <p className="text-sm font-bold uppercase tracking-wider text-lime">About us</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight md:text-5xl">
            Everyday payments, <span className="text-gradient">simplified.</span>
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-white/80">
            My Miracle Pay is a convenient digital platform designed to simplify everyday utility bill payments. From electricity and
            water to telecommunications and other essential services, we bring multiple payment options together in one accessible
            platform, making everyday payments easier, faster and more convenient.
          </p>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-4 pt-10 md:grid-cols-3">
        {[
          { Icon: Layers, t: "All in one place", d: "Mobile, electricity, water, internet, TV, wallets and driver payments." },
          { Icon: Zap, t: "Fast & easy", d: "Designed for your phone. Pay in a few taps, no account needed." },
          { Icon: ShieldCheck, t: "Safe & secure", d: "Card payments are processed by a secure payment gateway. We never store card details." },
        ].map(({ Icon, t, d }) => (
          <div key={t} className="rounded-3xl bg-white p-6 shadow-card ring-1 ring-navy/5">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy text-lime">
              <Icon className="h-6 w-6" />
            </span>
            <p className="mt-4 text-lg font-bold">{t}</p>
            <p className="mt-1 text-sm text-navy/60">{d}</p>
          </div>
        ))}
      </section>
      <section className="mx-auto max-w-5xl px-4 pt-10 text-center">
        <p className="text-navy/60">Questions? Call {SITE.phone} or email {SITE.email}</p>
        <Link href="/pay" className="mt-4 inline-flex rounded-2xl bg-lime px-8 py-3.5 font-extrabold text-navy shadow-glow">
          Start paying
        </Link>
      </section>
    </div>
  );
}
