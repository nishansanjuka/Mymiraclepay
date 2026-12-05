"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Loader2, Lock, ShieldCheck, User } from "lucide-react";
import {
  getProvider,
  guessMobileBrand,
  isValidMobile,
  normalizeMobile,
  validateTarget,
  type Provider,
} from "@/lib/providers";
import { addHistory, readMe, saveMe } from "@/lib/client/history";
import { lkrWhole } from "@/lib/format";
import { BrandMark } from "./ProviderTile";

const MOBILE_BRANDS = ["dialog", "mobitel", "hutch", "airtel"] as const;
const BRAND_LABEL: Record<string, string> = { dialog: "Dialog", mobitel: "Mobitel", hutch: "Hutch", airtel: "Airtel" };

type Errors = Partial<Record<"number" | "amount" | "mobile" | "email" | "form", string>>;

export function PayForm({
  mode,
  providerKey: initialKey,
  initialNumber = "",
  initialAmount,
  serviceFee = 0,
  dark = false,
}: {
  mode: "quick" | "provider";
  providerKey?: string;
  initialNumber?: string;
  initialAmount?: number;
  serviceFee?: number;
  dark?: boolean;
}) {
  const [providerKey, setProviderKey] = useState(initialKey ?? "dialog-prepaid");
  const provider = getProvider(providerKey) as Provider;
  const [brandTouched, setBrandTouched] = useState(Boolean(initialKey));
  const [number, setNumber] = useState(initialNumber);
  const [amount, setAmount] = useState(initialAmount ? String(initialAmount) : "");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);

  // Remember the customer's own details on this device so they only type them once.
  useEffect(() => {
    const me = readMe();
    /* eslint-disable react-hooks/set-state-in-effect -- reading localStorage after hydration */
    if (me.mobile) setMobile(me.mobile);
    if (me.email) setEmail(me.email);
    if (me.name) setName(me.name);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const brand = provider.brand;
  const plan = provider.plan ?? "Prepaid";
  const isMobileService = provider.input === "mobile";
  const receiptMobile = mobile || (isMobileService ? number : "");

  function onNumberChange(v: string) {
    setNumber(v);
    setErrors((e) => ({ ...e, number: undefined }));
    if (mode === "quick" && !brandTouched) {
      const g = guessMobileBrand(v);
      if (g) setProviderKey(`${g}-${plan.toLowerCase()}`);
    }
  }

  function pickBrand(b: string) {
    setBrandTouched(true);
    setProviderKey(`${b}-${plan.toLowerCase()}`);
  }

  function pickPlan(p: "Prepaid" | "Postpaid") {
    setProviderKey(`${brand}-${p.toLowerCase()}`);
  }

  const amountNum = Number(amount);
  const total = Number.isFinite(amountNum) && amountNum > 0 ? amountNum + serviceFee : 0;

  const detected = useMemo(() => (mode === "quick" ? guessMobileBrand(number) : null), [mode, number]);

  function validate(): Errors {
    const e: Errors = {};
    const t = validateTarget(provider, number);
    if (!t.ok) e.number = t.error;
    if (!amount) e.amount = "Enter an amount";
    else if (!Number.isInteger(amountNum)) e.amount = "Enter the amount in whole rupees";
    else if (amountNum < provider.minAmount) e.amount = `Minimum is ${lkrWhole(provider.minAmount)}`;
    else if (amountNum > provider.maxAmount) e.amount = `Maximum is ${lkrWhole(provider.maxAmount)}`;
    const rm = normalizeMobile(receiptMobile);
    if (!isValidMobile(rm)) e.mobile = "Enter your mobile number, like 0771234567";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Check your email address";
    return e;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      if ((e.mobile || e.email) && !isMobileService) setShowMore(true);
      if (e.mobile && isMobileService) setShowMore(true);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerKey,
          number,
          amount: amountNum,
          mobile: normalizeMobile(receiptMobile),
          email: email.trim(),
          name: name.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setErrors({ [data.field && data.field !== "providerKey" ? data.field : "form"]: data.error || "Something went wrong. Please try again." });
        setSubmitting(false);
        return;
      }
      const t = validateTarget(provider, number);
      addHistory({
        orderId: data.orderId,
        providerKey,
        providerName: provider.name,
        number: t.ok ? t.value : number,
        amount: amountNum,
        createdAt: new Date().toISOString(),
      });
      saveMe({ mobile: normalizeMobile(receiptMobile), email: email.trim() || undefined, name: name.trim() || undefined });
      window.location.assign(data.url);
    } catch {
      setErrors({ form: "Can't reach the server. Check your internet connection and try again." });
      setSubmitting(false);
    }
  }

  const label = dark ? "text-white/80" : "text-navy/70";
  const field =
    "w-full rounded-2xl border bg-white px-4 py-3.5 text-lg font-semibold text-navy placeholder:text-navy/30 outline-none transition focus:border-lime focus:ring-4 focus:ring-lime/25";
  const errCls = "border-red-400";
  const okCls = "border-navy/10";

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {mode === "quick" && (
        <div>
          <span className={`mb-2 block text-sm font-semibold ${label}`}>Network</span>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Mobile network">
            {MOBILE_BRANDS.map((b) => {
              const active = brand === b;
              return (
                <button
                  type="button"
                  key={b}
                  role="radio"
                  aria-checked={active}
                  onClick={() => pickBrand(b)}
                  className={`relative flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-2.5 text-xs font-bold transition ${
                    active
                      ? "border-lime bg-white text-navy shadow-glow"
                      : dark
                        ? "border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
                        : "border-navy/10 bg-white text-navy/70 hover:border-navy/30"
                  }`}
                >
                  <BrandMark brand={b} size="sm" />
                  {BRAND_LABEL[b]}
                  {active && (
                    <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-lime text-navy">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className={`mt-3 grid grid-cols-2 gap-1 rounded-2xl p-1 ${dark ? "bg-white/10" : "bg-navy/5"}`}>
            {(["Prepaid", "Postpaid"] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={plan === p}
                onClick={() => pickPlan(p)}
                className={`rounded-xl py-2 text-sm font-bold transition ${
                  plan === p ? "bg-white text-navy shadow" : dark ? "text-white/70" : "text-navy/60"
                }`}
              >
                {p === "Prepaid" ? "Reload (Prepaid)" : "Bill (Postpaid)"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="number" className={`mb-2 block text-sm font-semibold ${label}`}>
          {provider.inputLabel}
        </label>
        <input
          id="number"
          inputMode={isMobileService ? "tel" : "text"}
          autoComplete={isMobileService ? "tel-national" : "off"}
          placeholder={provider.inputHint}
          value={number}
          onChange={(e) => onNumberChange(e.target.value)}
          className={`${field} ${errors.number ? errCls : okCls} tracking-wide`}
          aria-invalid={!!errors.number}
          aria-describedby="number-msg"
        />
        <p id="number-msg" className={`mt-1.5 min-h-5 text-sm ${errors.number ? "text-red-500" : dark ? "text-white/60" : "text-navy/50"}`}>
          {errors.number ??
            (mode === "quick" && detected && !brandTouched
              ? `Looks like ${BRAND_LABEL[detected]}. Tap another network if you've switched.`
              : !isMobileService
                ? provider.inputHint
                : "")}
        </p>
      </div>

      <div>
        <label htmlFor="amount" className={`mb-2 block text-sm font-semibold ${label}`}>
          Amount
        </label>
        <div className={`flex items-center rounded-2xl border bg-white transition focus-within:border-lime focus-within:ring-4 focus-within:ring-lime/25 ${errors.amount ? errCls : okCls}`}>
          <span className="pl-4 text-lg font-bold text-navy/40">Rs.</span>
          <input
            id="amount"
            ref={amountRef}
            type="number"
            inputMode="numeric"
            min={provider.minAmount}
            max={provider.maxAmount}
            step={1}
            placeholder="0"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value.replace(/[^\d]/g, ""));
              setErrors((x) => ({ ...x, amount: undefined }));
            }}
            className="w-full rounded-2xl bg-transparent px-2 py-3.5 text-2xl font-extrabold text-navy outline-none placeholder:text-navy/25"
            aria-invalid={!!errors.amount}
          />
        </div>
        <div className="no-scrollbar -mx-1 mt-2.5 flex gap-2 overflow-x-auto px-1 pb-1">
          {provider.quickAmounts.map((a) => (
            <button
              type="button"
              key={a}
              onClick={() => {
                setAmount(String(a));
                setErrors((x) => ({ ...x, amount: undefined }));
              }}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-bold transition ${
                amountNum === a
                  ? "border-lime bg-lime text-navy"
                  : dark
                    ? "border-white/15 bg-white/5 text-white hover:bg-white/10"
                    : "border-navy/10 bg-white text-navy hover:border-navy/30"
              }`}
            >
              {a.toLocaleString()}
            </button>
          ))}
        </div>
        <p className={`mt-1 min-h-5 text-sm ${errors.amount ? "text-red-500" : dark ? "text-white/50" : "text-navy/45"}`}>
          {errors.amount ?? `${lkrWhole(provider.minAmount)} – ${lkrWhole(provider.maxAmount)}`}
        </p>
      </div>

      {/* Receipt details: required mobile for bills, optional extras behind a toggle */}
      {!isMobileService && (
        <div>
          <label htmlFor="mobile" className={`mb-2 block text-sm font-semibold ${label}`}>
            Your mobile number <span className="font-normal opacity-70">(for the receipt SMS)</span>
          </label>
          <input
            id="mobile"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="07X XXX XXXX"
            value={mobile}
            onChange={(e) => {
              setMobile(e.target.value);
              setErrors((x) => ({ ...x, mobile: undefined }));
            }}
            className={`${field} ${errors.mobile ? errCls : okCls}`}
            aria-invalid={!!errors.mobile}
          />
          {errors.mobile && <p className="mt-1.5 text-sm text-red-500">{errors.mobile}</p>}
        </div>
      )}

      <div className={`rounded-2xl ${dark ? "bg-white/5" : "bg-navy/[0.03]"}`}>
        <button
          type="button"
          onClick={() => setShowMore((s) => !s)}
          aria-expanded={showMore}
          className={`flex w-full items-center justify-between px-4 py-3 text-sm font-semibold ${dark ? "text-white/80" : "text-navy/70"}`}
        >
          <span className="inline-flex items-center gap-2">
            <User className="h-4 w-4" /> Receipt details <span className="font-normal opacity-60">(optional)</span>
          </span>
          <ChevronDown className={`h-4 w-4 transition ${showMore ? "rotate-180" : ""}`} />
        </button>
        {showMore && (
          <div className="space-y-3 px-4 pb-4">
            {isMobileService && (
              <div>
                <label htmlFor="rmobile" className={`mb-1 block text-xs font-semibold ${label}`}>
                  Send receipt SMS to
                </label>
                <input
                  id="rmobile"
                  inputMode="tel"
                  placeholder={number || "07X XXX XXXX"}
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value);
                    setErrors((x) => ({ ...x, mobile: undefined }));
                  }}
                  className={`${field} !py-3 !text-base ${errors.mobile ? errCls : okCls}`}
                />
                {errors.mobile && <p className="mt-1 text-sm text-red-500">{errors.mobile}</p>}
              </div>
            )}
            <div>
              <label htmlFor="name" className={`mb-1 block text-xs font-semibold ${label}`}>
                Your name
              </label>
              <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={`${field} !py-3 !text-base ${okCls}`} />
            </div>
            <div>
              <label htmlFor="email" className={`mb-1 block text-xs font-semibold ${label}`}>
                Email for receipt
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((x) => ({ ...x, email: undefined }));
                }}
                className={`${field} !py-3 !text-base ${errors.email ? errCls : okCls}`}
              />
              {errors.email ? (
                <p className="mt-1 text-sm text-red-500">{errors.email}</p>
              ) : (
                <p className={`mt-1 text-xs ${dark ? "text-white/50" : "text-navy/45"}`}>Add your email to go straight to the card page.</p>
              )}
            </div>
          </div>
        )}
      </div>

      {total > 0 && (
        <div className={`rounded-2xl border p-4 text-sm ${dark ? "border-white/15 bg-white/5 text-white" : "border-navy/10 bg-white text-navy"}`}>
          <div className="flex items-center gap-3">
            <BrandMark brand={brand} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{provider.name}</p>
              <p className="truncate opacity-70">{number || "—"}</p>
            </div>
          </div>
          <dl className="mt-3 space-y-1 border-t border-current/10 pt-3">
            <div className="flex justify-between opacity-80">
              <dt>Amount</dt>
              <dd>{lkrWhole(amountNum)}</dd>
            </div>
            {serviceFee > 0 && (
              <div className="flex justify-between opacity-80">
                <dt>Service fee</dt>
                <dd>{lkrWhole(serviceFee)}</dd>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold">
              <dt>Total</dt>
              <dd>{lkrWhole(total)}</dd>
            </div>
          </dl>
        </div>
      )}

      {errors.form && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {errors.form}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-lime px-6 py-4 text-lg font-extrabold text-navy shadow-glow transition hover:bg-lime-400 active:scale-[0.99] disabled:opacity-70"
      >
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" /> Opening secure payment…
          </>
        ) : (
          <>
            <Lock className="h-5 w-5" />
            {total > 0 ? `Pay ${lkrWhole(total)}` : "Continue to pay"}
            <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
          </>
        )}
      </button>
      <p className={`flex items-center justify-center gap-1.5 text-xs ${dark ? "text-white/55" : "text-navy/50"}`}>
        <ShieldCheck className="h-4 w-4 text-lime-600" /> Visa, Mastercard & more · Secured by Payments.lk
      </p>
    </form>
  );
}

