import type { Metadata } from "next";
import { ChevronDown, Mail, MessageCircle, Phone } from "lucide-react";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Help & FAQ" };

const FAQ = [
  { q: "Do I need an account?", a: "No. Choose a service, enter the number and amount, and pay by card. That's it." },
  { q: "How long does a reload take?", a: "Most mobile reloads arrive within seconds. Bill payments are sent to the provider right away and usually show on your account within a few minutes, though some providers take longer to update." },
  { q: "Which cards can I use?", a: "Visa, Mastercard and other cards accepted by Payments.lk, our secure payment gateway. We never see or store your card number." },
  { q: "I paid but the reload hasn't arrived.", a: `Open your receipt (Track or My payments) to see the status. If it says "We're confirming" or "We couldn't complete this yet", call us on ${SITE.phone} with your MMP reference. If we can't complete it, you get a full refund.` },
  { q: "I entered the wrong number.", a: `Contact us immediately on ${SITE.phone}. We'll try to help, but payments sent to a valid wrong number can't always be reversed, so please double-check before paying.` },
  { q: "Is there a fee?", a: "Any service fee is shown clearly before you pay, in the summary above the Pay button." },
  { q: "How do I get a receipt?", a: "After paying you'll see a receipt you can share or save. You can also find it any time under My payments on the same phone, or with Track and your MMP reference." },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:py-12">
      <h1 className="text-2xl font-extrabold tracking-tight md:text-4xl">How can we help?</h1>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <a href={SITE.phoneHref} className="flex items-center gap-3 rounded-2xl bg-navy p-4 text-white">
          <Phone className="h-6 w-6 text-lime" />
          <div><p className="text-xs text-white/60">Call</p><p className="font-bold">{SITE.phone}</p></div>
        </a>
        <a href={SITE.whatsappHref} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-navy/5">
          <MessageCircle className="h-6 w-6 text-lime-600" />
          <div><p className="text-xs text-navy/50">WhatsApp</p><p className="font-bold">Chat with us</p></div>
        </a>
        <a href={`mailto:${SITE.email}`} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-navy/5">
          <Mail className="h-6 w-6 text-lime-600" />
          <div className="min-w-0"><p className="text-xs text-navy/50">Email</p><p className="truncate font-bold">{SITE.email}</p></div>
        </a>
      </div>

      <h2 className="mt-10 text-xl font-extrabold">Frequently asked questions</h2>
      <div className="mt-4 space-y-2.5">
        {FAQ.map((f) => (
          <details key={f.q} className="group rounded-2xl bg-white p-4 shadow-card ring-1 ring-navy/5 open:ring-lime">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
              {f.q}
              <ChevronDown className="h-5 w-5 shrink-0 text-navy/40 transition group-open:rotate-180" />
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-navy/70">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
