import "server-only";
import { PaymentsLk } from "@payments-lk/node";
import { env } from "./env";

declare global {
  var __mmpLk: PaymentsLk | undefined;
}

export function lk(): PaymentsLk {
  if (!globalThis.__mmpLk) globalThis.__mmpLk = new PaymentsLk(env.paymentsLkSecretKey, env.paymentsLkApiBase ? { apiBase: env.paymentsLkApiBase } : {});
  return globalThis.__mmpLk;
}
