import { NextResponse } from "next/server";
import { getProvider, isValidMobile, normalizeMobile, validateTarget } from "@/lib/providers";
import { createOrder, setCheckout } from "@/lib/server/orders";
import { lk } from "@/lib/server/paymentslk";
import { env } from "@/lib/server/env";
import { clientIp, rateLimit } from "@/lib/server/ratelimit";

type Body = {
  providerKey?: unknown;
  number?: unknown;
  amount?: unknown;
  mobile?: unknown;
  name?: unknown;
  email?: unknown;
};

const bad = (error: string, field?: string) => NextResponse.json({ error, field }, { status: 400 });

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!rateLimit(`checkout:${ip}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many attempts. Please wait a minute and try again." }, { status: 429 });
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return bad("Invalid request");
  }

  // Everything is priced and checked here on the server; nothing from the browser is trusted.
  const provider = typeof body.providerKey === "string" ? getProvider(body.providerKey) : undefined;
  if (!provider) return bad("Please choose a service", "providerKey");

  const target = validateTarget(provider, String(body.number ?? ""));
  if (!target.ok) return bad(target.error, "number");

  const amount = Number(body.amount);
  if (!Number.isInteger(amount)) return bad("Enter the amount in whole rupees", "amount");
  if (amount < provider.minAmount || amount > provider.maxAmount) {
    return bad(`Amount must be between Rs. ${provider.minAmount.toLocaleString()} and Rs. ${provider.maxAmount.toLocaleString()}`, "amount");
  }

  const mobile = normalizeMobile(String(body.mobile ?? "") || (provider.input === "mobile" ? target.value : ""));
  if (!isValidMobile(mobile)) return bad("Enter your mobile number for the receipt, like 0771234567", "mobile");

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 120) : "";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("Enter a valid email address", "email");

  const feeCents = Math.round(env.serviceFeeLkr * 100);
  const order = await createOrder({
    provider_key: provider.key,
    provider_code: provider.code,
    provider_name: provider.name,
    account_number: target.value,
    amount_cents: amount * 100,
    fee_cents: feeCents,
    customer_mobile: mobile,
    customer_name: name || null,
    customer_email: email || null,
    client_ip: ip,
  });

  try {
    const checkout = await lk().checkouts.create(
      {
        amountCents: order.total_cents,
        description: `${provider.name} - ${target.value}`.slice(0, 200),
        reference: order.id,
        successUrl: `${env.siteUrl}/order/${order.id}`,
        cancelUrl: `${env.siteUrl}/order/${order.id}`,
        // With name + email the customer skips the details form and goes straight to the card page.
        ...(email ? { customer: { name: name || "My Miracle Pay customer", email, phone: mobile } } : {}),
      },
      { idempotencyKey: `order-${order.id}` },
    );
    await setCheckout(order.id, checkout.id, checkout.url);
    return NextResponse.json({ orderId: order.id, url: checkout.url });
  } catch (e) {
    console.error("[checkout] create failed", e);
    return NextResponse.json(
      { error: "We couldn't open the payment page right now. Please try again in a moment.", orderId: order.id },
      { status: 502 },
    );
  }
}
