import "server-only";
import { env } from "./env";

export const ZRELOAD_CODES: Record<number, string> = {
  101: "PAYMENT SUCCESS",
  102: "PAYMENT SENDING",
  103: "REQUEST SUBMITTED",
  900: "INVALID HASH",
  901: "LOW CREDIT BALANCE",
  902: "DUPLICATE REQUEST WITHIN 5 MINUTES",
  903: "DUPLICATE MERCHANT REFERENCE",
  904: "OPERATOR DOWN",
  905: "INVALID PROVIDER CODE",
  906: "IP ADDRESS NOT ALLOWED",
  907: "ACCOUNT ERROR",
  908: "PAYMENT FAILED",
  909: "REFERENCE ID NOT FOUND",
  910: "INVALID USERNAME OR API KEY",
  911: "SUBJECT OR MESSAGE EMPTY",
};

export type ZreloadOutcome =
  | "success" // 101
  | "submitted" // 102, 103
  | "duplicate" // 903: ZReload already has this merchant reference; the earlier request stands
  | "rejected" // other 9xx (incl. 902 same number+amount within 5 minutes): nothing was sent
  | "unknown"; // timeout, network error or an answer we could not read

export interface ZreloadResult {
  outcome: ZreloadOutcome;
  code: number | null;
  message: string;
  raw: string;
}

export interface RechargeRequest {
  number: string;
  providerCode: string;
  amount: number; // whole LKR
  merchantRef: string;
  refMobileNumber: string;
}

function classify(code: number | null): ZreloadOutcome {
  if (code === 101) return "success";
  if (code === 102 || code === 103) return "submitted";
  if (code === 903) return "duplicate";
  if (code !== null && code >= 900 && code <= 911) return "rejected";
  return "unknown";
}

const KNOWN = Object.keys(ZRELOAD_CODES).map(Number);

/** ZReload's exact response shape isn't documented, so look for a known code wherever it is. */
export function extractCode(raw: string): number | null {
  try {
    const json = JSON.parse(raw);
    const seen: unknown[] = [];
    const walk = (v: unknown): number | null => {
      if (v == null || seen.includes(v)) return null;
      if (typeof v === "number" || typeof v === "string") {
        const n = Number(String(v).trim());
        return KNOWN.includes(n) ? n : null;
      }
      if (typeof v === "object") {
        seen.push(v);
        const o = v as Record<string, unknown>;
        for (const k of ["status_code", "response_code", "code", "status", "result", "resp_code"]) {
          if (k in o) {
            const n = walk(o[k]);
            if (n !== null) return n;
          }
        }
        for (const val of Object.values(o)) {
          const n = walk(val);
          if (n !== null) return n;
        }
      }
      return null;
    };
    const n = walk(json);
    if (n !== null) return n;
  } catch {
    /* not JSON */
  }
  const m = raw.match(/\b(10[1-3]|90\d|91[01])\b/);
  return m ? Number(m[1]) : null;
}

export async function sendRecharge(req: RechargeRequest): Promise<ZreloadResult> {
  if (env.zreloadMock) {
    const raw = JSON.stringify({ status: 101, message: "MOCK PAYMENT SUCCESS", merchant_ref: req.merchantRef });
    return { outcome: "success", code: 101, message: "PAYMENT SUCCESS (mock)", raw };
  }

  // Sandbox card payments take no money, and their test card numbers are public.
  // Sending a real reload for one would give airtime away, so with a test key the
  // reload is only simulated. Real reloads start when the key is switched to sk_live_.
  if (!env.paymentsLkLive) {
    const raw = JSON.stringify({ status: 101, message: "SANDBOX: NOT SENT", merchant_ref: req.merchantRef });
    return { outcome: "success", code: 101, message: "PAYMENT SUCCESS (sandbox, reload not sent: Payments.lk test key)", raw };
  }

  const body = JSON.stringify({
    user_name: env.zreloadUsername,
    api_key: env.zreloadApiKey,
    number: req.number,
    provider_code: req.providerCode,
    amount: String(req.amount),
    merchant_ref: req.merchantRef,
    ref_mobile_number: req.refMobileNumber,
  });

  let raw = "";
  try {
    const res = await fetch(env.zreloadUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    });
    raw = await res.text();
  } catch (err) {
    // We don't know whether ZReload received it. Never auto-retry with a new reference.
    return { outcome: "unknown", code: null, message: `No response from ZReload: ${(err as Error).message}`, raw };
  }

  const code = extractCode(raw);
  const outcome = classify(code);
  return {
    outcome,
    code,
    message: code !== null ? ZRELOAD_CODES[code] : "Unrecognised response from ZReload",
    raw,
  };
}
