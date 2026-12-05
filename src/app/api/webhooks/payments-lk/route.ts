import { constructEvent, WEBHOOK_SIGNATURE_HEADER } from "@payments-lk/node";
import { env } from "@/lib/server/env";
import { handleSucceededPayment } from "@/lib/server/fulfil";
import { getOrder, markCanceled } from "@/lib/server/orders";

export async function POST(req: Request) {
  // Verify against the raw body, exactly as received.
  const raw = await req.text();
  let event;
  try {
    event = constructEvent(raw, req.headers.get(WEBHOOK_SIGNATURE_HEADER), env.paymentsLkWebhookSecret);
  } catch {
    return new Response("invalid signature", { status: 400 });
  }

  try {
    if (event.type === "payment.succeeded") {
      await handleSucceededPayment(event.data);
    } else if (event.type === "payment.failed") {
      const ref = event.data.reference;
      if (ref && getOrder(ref)) markCanceled(ref);
    }
  } catch (e) {
    console.error("[webhook] handling failed", e);
    return new Response("error", { status: 500 }); // Payments.lk retries
  }
  return new Response("ok", { status: 200 });
}
