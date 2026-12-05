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
  /** When "true", ZReload is not called and every reload is treated as a success. For local testing only. */
  get zreloadMock() {
    return process.env.ZRELOAD_MOCK === "true";
  },
  /** Flat convenience fee added to every payment, in LKR. Default 0. */
  get serviceFeeLkr() {
    const n = Number(process.env.SERVICE_FEE_LKR || "0");
    return Number.isFinite(n) && n >= 0 ? n : 0;
  },
  get databasePath() {
    return process.env.DATABASE_PATH || "./data/mymiraclepay.db";
  },
  get adminPassword() {
    return process.env.ADMIN_PASSWORD || "";
  },
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
};
