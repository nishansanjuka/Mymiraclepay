import "server-only";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return v;
}

export const env = {
  get siteUrl() {
    return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  },
  get paymentsLkSecretKey() {
    return required("PAYMENTS_LK_SECRET_KEY");
  },
  get paymentsLkWebhookSecret() {
    return required("PAYMENTS_LK_WEBHOOK_SECRET");
  },
  /** Leave empty for the real API (https://api.payments.lk). */
  get paymentsLkApiBase() {
    return process.env.PAYMENTS_LK_API_BASE || "";
  },
  get zreloadUsername() {
    return required("ZRELOAD_USERNAME");
  },
  get zreloadApiKey() {
    return required("ZRELOAD_API_KEY");
  },
  get zreloadUrl() {
    return process.env.ZRELOAD_URL || "https://app.zreload.com/post/send-recharge/";
  },
  /**
   * Whether card payments are real: only a live Payments.lk key (sk_live_...) takes
   * real money. With a test key, ZReload is never called, whatever ZRELOAD_MOCK says.
   */
  get paymentsLkLive() {
    return (process.env.PAYMENTS_LK_SECRET_KEY || "").startsWith("sk_live_");
  },
  /** When "true", ZReload is not called and every reload is treated as a success. For local testing only. */
  get zreloadMock() {
    return process.env.ZRELOAD_MOCK === "true";
  },
  /** Flat convenience fee added to every payment, in LKR. Default 0. */
  get serviceFeeLkr() {
    const n = Number(process.env.SERVICE_FEE_LKR || "0");
    return Number.isFinite(n) && n >= 0 ? n : 0;
  },
  /** PostgreSQL connection string, e.g. postgres://mmp:secret@localhost:5432/mymiraclepay */
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  /** Shared secret etabets signs its requests with, and we sign our notifications with. Empty = connector off. */
  get etabetsApiSecret() {
    return process.env.ETABETS_API_SECRET || "";
  },
  /** Where we tell etabets that a deposit changed, e.g. https://api.etabets.com/mmp/notify. Empty = etabets polls only. */
  get etabetsNotifyUrl() {
    return process.env.ETABETS_NOTIFY_URL || "";
  },
  /** Deposit limits for etabets, in whole LKR. */
  get etabetsMinLkr() {
    const n = Number(process.env.ETABETS_MIN_LKR || "100");
    return Number.isInteger(n) && n > 0 ? n : 100;
  },
  get etabetsMaxLkr() {
    const n = Number(process.env.ETABETS_MAX_LKR || "500000");
    return Number.isInteger(n) && n > 0 ? n : 500000;
  },
  get adminPassword() {
    return process.env.ADMIN_PASSWORD || "";
  },
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
};
