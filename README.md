# My Miracle Pay

Mobile-first reload and bill payment website for Sri Lanka, built with Next.js 16.
Customers pay by card through **Payments.lk**, and the reload or bill payment is then sent through **ZReload**.

## How a payment works

1. The customer picks a service, enters the number or account and the amount (`/pay/[service]`, or the quick reload on the home page).
2. `POST /api/checkout` checks every field on the server, saves an order (`pending`) in SQLite and creates a Payments.lk checkout. The customer goes to the hosted card page.
3. The payment is confirmed in **two places**, and either one is enough:
   - **Return page** `/order/[id]?checkout=…`: the server reads the checkout from Payments.lk. The URL alone proves nothing.
   - **Webhook** `POST /api/webhooks/payments-lk`: the signed `payment.succeeded` event. This covers customers who close the browser.
4. Once paid, the order is **claimed atomically** (`paid → processing`), so ZReload is called only once even when the webhook and the return page arrive together. The order's reference is sent as `merchant_ref`.
5. The ZReload answer sets the final status:

| ZReload | Order status | Customer sees |
| --- | --- | --- |
| 101 | `completed` | Payment successful |
| 102, 103 | `submitted` | Payment received, being processed |
| 900–911 (except 903) | `failed` | "We couldn't complete this yet": retry or refund it in admin |
| 903, timeout or an answer we can't read | `review` | "We're confirming". Check the ZReload portal before retrying |

## Admin panel: `/admin`

Sign in with `ADMIN_PASSWORD`. You can see and search orders and see 30-day totals. Each order has these actions:
- **Retry send**: for a `failed` order. It uses a new ZReload reference (`<id>R2`), because ZReload sent nothing the first time.
- **Retry (same ref)**: for a `review` order. It uses the same reference, so ZReload answers 903 if it already has the request. This means a retry can't reload the customer twice.
- **Mark completed**: use this after you confirm the order in the ZReload portal.
- **Refund customer**: issues a full refund through Payments.lk.

## Setup

```bash
npm install
npm run setup   # creates .env.local with test settings and prints your admin password
npm run dev
```

Then open http://localhost:3000. To test card payments, put your Payments.lk sandbox key in `.env.local`.

Production:

```bash
npm run build
npm start            # or run under pm2 / systemd behind nginx with HTTPS
```

### Environment variables
See `.env.example`. The main ones:
- `SITE_URL`: the public https address. It is used for the Payments.lk return links.
- `PAYMENTS_LK_SECRET_KEY`, `PAYMENTS_LK_WEBHOOK_SECRET`: from the Payments.lk dashboard → Developers. Add a webhook endpoint at `https://YOUR_DOMAIN/api/webhooks/payments-lk`.
- `ZRELOAD_USERNAME`, `ZRELOAD_API_KEY`: your ZReload credentials. **Keep them only in the server's env file, never in git.**
- `ZRELOAD_MOCK=true`: skips ZReload and treats every reload as successful. Use it only for local testing.
- `SERVICE_FEE_LKR`: a flat fee added to each payment. It is shown to the customer before they pay.
- `ADMIN_PASSWORD` (10+ characters), `SESSION_SECRET` (random, e.g. `openssl rand -hex 32`).

### Hosting notes
- **ZReload only accepts whitelisted IP addresses (error 906).** Host the site on a server with a fixed IP, such as a VPS, and ask ZReload to whitelist that IP. Serverless hosts like Vercel use changing IPs and will not work for this.
- Orders are stored in SQLite (`DATABASE_PATH`, default `./data/mymiraclepay.db`). Back up this file regularly. Run a single Node process: the rate limiter runs in memory.
- Put the app behind HTTPS (for example nginx with Let's Encrypt). The admin cookie is marked `Secure` when `SITE_URL` is https.

## Project layout

```
src/lib/providers.ts          all 27 services, ZReload codes, validation
src/lib/server/orders.ts      order database + status changes
src/lib/server/fulfil.ts      payment confirmation + once-only ZReload send
src/lib/server/zreload.ts     ZReload API client + response codes
src/lib/server/paymentslk.ts  Payments.lk client
src/app/api/…                 checkout, order status, webhook
src/app/…                     pages (home, pay, order, track, history, help, about, privacy, admin)
src/components/PayForm.tsx    the payment form used everywhere
```
