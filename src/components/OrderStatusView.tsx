"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Clock, Copy, Loader2, Phone, Printer, RotateCcw, Share2, X } from "lucide-react";
import type { PublicOrder } from "@/lib/server/orders";
import { getProvider } from "@/lib/providers";
import { formatDate, lkr } from "@/lib/format";
import { SITE } from "@/lib/site";
import { BrandMark } from "./ProviderTile";

const WORKING = new Set(["paid", "processing"]);

type View = {
  tone: "success" | "working" | "warn" | "fail" | "wait";
  title: string;
  text: string;
};

function view(o: PublicOrder, returned?: string): View {
  switch (o.status) {
    case "completed":
      return { tone: "success", title: "Payment successful!", text: `${lkr(o.amountCents)} has been sent to ${o.accountNumber}.` };
    case "submitted":
      return { tone: "success", title: "Payment received", text: "Your request is with the provider and usually completes within a few minutes." };
    case "paid":
    case "processing":
      return { tone: "working", title: "Sending your payment…", text: "Payment received. We're sending it to the provider now. Please keep this page open." };
    case "review":
      return { tone: "warn", title: "We're confirming with the provider", text: "Your payment was received. We're double-checking the result with the provider. If it hasn't arrived within 30 minutes, please contact us." };
    case "failed":
      return { tone: "warn", title: "We couldn't complete this yet", text: "Your payment was received but the provider didn't accept it. Our team will retry or refund you in full. You don't need to pay again." };
    case "refunded":
      return { tone: "fail", title: "Refunded", text: "This payment was refunded to your card. Refunds can take 5–10 working days to appear." };
    case "canceled":
      return { tone: "fail", title: "Payment not completed", text: "No money was taken for this payment. You can try again." };
    case "pending":
    default:
      if (returned && returned !== "succeeded")
        return { tone: "fail", title: "Payment not completed", text: "The card payment didn't go through. No money was taken. You can try again." };
      return { tone: "wait", title: "Waiting for payment", text: "We haven't received the card payment for this order yet." };
  }
}

const TONE = {
  success: { ring: "bg-lime", icon: <Check className="h-10 w-10" strokeWidth={3} />, iconCls: "bg-lime text-navy" },
  working: { ring: "bg-lime", icon: <Loader2 className="h-10 w-10 animate-spin" />, iconCls: "bg-navy text-lime" },
  warn: { ring: "bg-amber-400", icon: <AlertTriangle className="h-9 w-9" />, iconCls: "bg-amber-400 text-navy" },
  fail: { ring: "bg-red-400", icon: <X className="h-10 w-10" strokeWidth={3} />, iconCls: "bg-red-500 text-white" },
  wait: { ring: "bg-white", icon: <Clock className="h-9 w-9" />, iconCls: "bg-white/15 text-white" },
};

export function OrderStatusView({ initial, checkoutId, returned }: { initial: PublicOrder; checkoutId?: string; returned?: string }) {
  const [order, setOrder] = useState(initial);
  const [confirming, setConfirming] = useState(Boolean(checkoutId) && (initial.status === "pending" || initial.status === "canceled"));
  const [copied, setCopied] = useState(false);
  const started = useRef(false);

  // 1) Back from the payment page: ask our server to verify the checkout with Payments.lk.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!checkoutId) return;
    const url = new URL(window.location.href);
    (async () => {
      try {
        const res = await fetch(`/api/orders/${initial.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ checkoutId }),
        });
        if (res.ok) setOrder(await res.json());
      } finally {
        setConfirming(false);
        url.searchParams.delete("checkout");
        window.history.replaceState(null, "", url.toString());
      }
    })();
  }, [checkoutId, initial.id]);

  // 2) While the payment is being sent (or the webhook may still arrive), poll for updates.
  useEffect(() => {
    if (confirming) return;
    const shouldPoll = WORKING.has(order.status) || (order.status === "pending" && (!returned || returned === "succeeded"));
    if (!shouldPoll) return;
    let n = 0;
    const t = setInterval(async () => {
      n++;
      if (n > 60) return clearInterval(t);
      const res = await fetch(`/api/orders/${order.id}`, { cache: "no-store" }).catch(() => null);
      if (res?.ok) {
        const next = (await res.json()) as PublicOrder;
        setOrder(next);
      }
    }, 3000);
    return () => clearInterval(t);
  }, [confirming, order.id, order.status, returned]);

  const v = confirming
    ? { tone: "working" as const, title: "Confirming your payment…", text: "This only takes a moment. Please don't close this page." }
    : view(order, returned);
  const tone = TONE[v.tone];
  const provider = getProvider(order.providerKey);
  const tryAgainHref = `/pay/${order.providerKey}?number=${encodeURIComponent(order.accountNumber)}&amount=${order.amountCents / 100}`;

  async function copyId() {
    await navigator.clipboard?.writeText(order.id).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function share() {
    const text = `My Miracle Pay receipt ${order.id}: ${order.providerName} ${order.accountNumber} ${lkr(order.totalCents)}`;
    if (navigator.share) await navigator.share({ title: "Payment receipt", text, url: window.location.href }).catch(() => {});
    else await navigator.clipboard?.writeText(`${text} ${window.location.href}`).catch(() => {});
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 md:py-12">
      <div className="overflow-hidden rounded-[2rem] bg-white shadow-card ring-1 ring-navy/5 print:shadow-none">
        <div className="bg-hero relative px-6 pb-8 pt-10 text-center text-white">
          <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative mx-auto h-20 w-20">
            {(v.tone === "working" || v.tone === "success") && (
              <span className={`absolute inset-0 animate-pulse-ring rounded-full ${tone.ring}`} aria-hidden />
            )}
            <span className={`relative flex h-20 w-20 items-center justify-center rounded-full ${tone.iconCls}`}>{tone.icon}</span>
          </div>
          <h1 className="relative mt-5 text-2xl font-extrabold" aria-live="polite">
            {v.title}
          </h1>
          <p className="relative mx-auto mt-2 max-w-sm text-sm text-white/75">{v.text}</p>
          <p className="relative mt-5 text-4xl font-extrabold tracking-tight">{lkr(order.totalCents)}</p>
        </div>

        {/* Receipt notch */}
        <div className="relative h-4">
          <span className="absolute -left-3 top-0 h-6 w-6 rounded-full bg-mist" />
          <span className="absolute -right-3 top-0 h-6 w-6 rounded-full bg-mist" />
          <div className="mx-6 border-t-2 border-dashed border-navy/10 pt-2" />
        </div>

        <div className="px-6 pb-6">
          <div className="flex items-center gap-3">
            {provider && <BrandMark brand={provider.brand} />}
            <div className="min-w-0">
              <p className="truncate font-bold">{order.providerName}</p>
              <p className="truncate text-sm text-navy/60">{order.accountNumber}</p>
            </div>
          </div>
          <dl className="mt-5 space-y-2.5 text-sm">
            <Row k="Reference">
              <button onClick={copyId} className="inline-flex items-center gap-1.5 font-mono font-bold text-navy">
                {order.id}
                {copied ? <Check className="h-4 w-4 text-lime-600" /> : <Copy className="h-4 w-4 text-navy/40" />}
              </button>
            </Row>
            <Row k="Date">{formatDate(order.paidAt ?? order.createdAt)}</Row>
            <Row k="Amount">{lkr(order.amountCents)}</Row>
            {order.feeCents > 0 && <Row k="Service fee">{lkr(order.feeCents)}</Row>}
            <Row k="Total paid" strong>
              {["pending", "canceled"].includes(order.status) ? "—" : lkr(order.totalCents)}
            </Row>
          </dl>

          <div className="mt-6 grid gap-2.5 print:hidden">
            {(v.tone === "fail" || v.tone === "wait") && order.status !== "refunded" && (
              <Link href={tryAgainHref} className="flex items-center justify-center gap-2 rounded-2xl bg-lime py-3.5 font-extrabold text-navy shadow-glow">
                <RotateCcw className="h-5 w-5" /> Try again
              </Link>
            )}
            {v.tone === "success" && (
              <Link href={tryAgainHref} className="flex items-center justify-center gap-2 rounded-2xl bg-lime py-3.5 font-extrabold text-navy shadow-glow">
                <RotateCcw className="h-5 w-5" /> Pay again
              </Link>
            )}
            {v.tone === "warn" && (
              <a href={SITE.phoneHref} className="flex items-center justify-center gap-2 rounded-2xl bg-navy py-3.5 font-extrabold text-white">
                <Phone className="h-5 w-5" /> Call support {SITE.phone}
              </a>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button onClick={share} className="flex items-center justify-center gap-2 rounded-2xl bg-navy/5 py-3 text-sm font-bold">
                <Share2 className="h-4 w-4" /> Share
              </button>
              <button onClick={() => window.print()} className="flex items-center justify-center gap-2 rounded-2xl bg-navy/5 py-3 text-sm font-bold">
                <Printer className="h-4 w-4" /> Save receipt
              </button>
            </div>
            <Link href="/" className="py-2 text-center text-sm font-semibold text-navy/60 hover:text-navy">
              Back to home
            </Link>
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-navy/50">
        Keep your reference <span className="font-mono font-bold">{order.id}</span> if you contact support.
      </p>
    </div>
  );
}

function Row({ k, children, strong }: { k: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-4 ${strong ? "border-t border-navy/10 pt-2.5 text-base font-extrabold" : ""}`}>
      <dt className={strong ? "" : "text-navy/55"}>{k}</dt>
      <dd className="text-right font-semibold">{children}</dd>
    </div>
  );
}
