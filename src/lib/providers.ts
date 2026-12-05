/**
 * Every service My Miracle Pay can pay through ZReload.
 *
 * `key` is our own unique id (used in URLs). `code` is the ZReload provider code.
 * Several services share one ZReload code (e.g. SLT Fiber / MegaLine / PEO TV all use SLTB),
 * which is why the URL uses `key`, not `code`.
 */

export type CategoryId = "mobile" | "utilities" | "internet" | "tv" | "wallet" | "driver";

export type InputKind = "mobile" | "account";

export interface Provider {
  key: string;
  name: string;
  short: string;
  code: string;
  category: CategoryId;
  brand: string; // brand group, used for the colored tile
  plan?: "Prepaid" | "Postpaid";
  input: InputKind;
  inputLabel: string;
  inputHint: string;
  minAmount: number; // LKR
  maxAmount: number; // LKR
  quickAmounts: number[];
}

export interface Category {
  id: CategoryId;
  label: string;
  description: string;
  zreloadType: string;
}

export const CATEGORIES: Category[] = [
  { id: "mobile", label: "Mobile", description: "Reload & bill pay", zreloadType: "MOBILE" },
  { id: "utilities", label: "Utilities", description: "Electricity & water", zreloadType: "UTILITIES" },
  { id: "internet", label: "Internet & Phone", description: "Fixed line & broadband", zreloadType: "FIXEDLINE / INTERNET" },
  { id: "tv", label: "Television", description: "TV subscriptions", zreloadType: "TELEVISION" },
  { id: "wallet", label: "Wallets", description: "eZ Cash & mCash", zreloadType: "OTHER" },
  { id: "driver", label: "Drivers", description: "PickMe & Uber", zreloadType: "TAXI" },
];

/** Logo tile for each brand, in /public/logos (square 256px PNGs). */
export const BRAND_LOGOS: Record<string, string> = {
  dialog: "dialog",
  dialogtv: "dialogtv",
  mobitel: "mobitel",
  hutch: "hutch",
  airtel: "airtel",
  ceb: "ceb",
  leco: "leco",
  water: "water",
  slt: "slt",
  sltfibre: "sltfibre",
  smarthome: "smarthome",
  sltcitylink: "slt",
  peotv: "peotv",
  ezcash: "ezcash",
  mcash: "mcash",
  pickme: "pickme",
  uber: "uber",
  ubereats: "ubereats",
};

/** Fallback letter tile, used only if a brand has no logo. */
export const BRANDS: Record<string, { bg: string; fg: string; mark: string }> = {
  dialog: { bg: "#b5121b", fg: "#ffffff", mark: "D" },
  mobitel: { bg: "#00a651", fg: "#ffffff", mark: "M" },
  hutch: { bg: "#ff6a00", fg: "#ffffff", mark: "H" },
  airtel: { bg: "#e40000", fg: "#ffffff", mark: "A" },
  ceb: { bg: "#f5b400", fg: "#001749", mark: "CEB" },
  leco: { bg: "#0072bc", fg: "#ffffff", mark: "LE" },
  water: { bg: "#00a3e0", fg: "#ffffff", mark: "W" },
  slt: { bg: "#1b3f94", fg: "#ffffff", mark: "SLT" },
  ezcash: { bg: "#ec1c24", fg: "#ffffff", mark: "eZ" },
  mcash: { bg: "#00a651", fg: "#ffffff", mark: "m" },
  pickme: { bg: "#ffd200", fg: "#1a1a1a", mark: "P" },
  uber: { bg: "#000000", fg: "#ffffff", mark: "U" },
};

const MOBILE_IN = {
  input: "mobile" as const,
  inputLabel: "Mobile number",
  inputHint: "e.g. 0771234567",
};

const PREPAID_AMOUNTS = [50, 100, 200, 500, 1000];
const BILL_AMOUNTS = [500, 1000, 2000, 5000];

export const PROVIDERS: Provider[] = [
  // ---- Mobile ----
  { key: "dialog-prepaid", name: "Dialog Mobile - Prepaid", short: "Dialog", plan: "Prepaid", code: "DIAP", category: "mobile", brand: "dialog", ...MOBILE_IN, minAmount: 20, maxAmount: 10000, quickAmounts: PREPAID_AMOUNTS },
  { key: "dialog-postpaid", name: "Dialog Mobile - Postpaid", short: "Dialog", plan: "Postpaid", code: "DIAB", category: "mobile", brand: "dialog", ...MOBILE_IN, minAmount: 50, maxAmount: 100000, quickAmounts: BILL_AMOUNTS },
  { key: "mobitel-prepaid", name: "Mobitel Mobile - Prepaid", short: "Mobitel", plan: "Prepaid", code: "MOBP", category: "mobile", brand: "mobitel", ...MOBILE_IN, minAmount: 20, maxAmount: 10000, quickAmounts: PREPAID_AMOUNTS },
  { key: "mobitel-postpaid", name: "Mobitel Mobile - Postpaid", short: "Mobitel", plan: "Postpaid", code: "MOBB", category: "mobile", brand: "mobitel", ...MOBILE_IN, minAmount: 50, maxAmount: 100000, quickAmounts: BILL_AMOUNTS },
  { key: "hutch-prepaid", name: "Hutch Mobile - Prepaid", short: "Hutch", plan: "Prepaid", code: "HUTP", category: "mobile", brand: "hutch", ...MOBILE_IN, minAmount: 20, maxAmount: 10000, quickAmounts: PREPAID_AMOUNTS },
  { key: "hutch-postpaid", name: "Hutch Mobile - Postpaid", short: "Hutch", plan: "Postpaid", code: "HUTB", category: "mobile", brand: "hutch", ...MOBILE_IN, minAmount: 50, maxAmount: 100000, quickAmounts: BILL_AMOUNTS },
  { key: "airtel-prepaid", name: "Airtel Mobile - Prepaid", short: "Airtel", plan: "Prepaid", code: "AIRP", category: "mobile", brand: "airtel", ...MOBILE_IN, minAmount: 20, maxAmount: 10000, quickAmounts: PREPAID_AMOUNTS },
  { key: "airtel-postpaid", name: "Airtel Mobile - Postpaid", short: "Airtel", plan: "Postpaid", code: "AIRB", category: "mobile", brand: "airtel", ...MOBILE_IN, minAmount: 50, maxAmount: 100000, quickAmounts: BILL_AMOUNTS },

  // ---- Utilities ----
  { key: "ceb", name: "Ceylon Electricity Board (CEB)", short: "CEB", code: "CEBB", category: "utilities", brand: "ceb", input: "account", inputLabel: "Electricity account number", inputHint: "10-digit number on your bill", minAmount: 50, maxAmount: 500000, quickAmounts: BILL_AMOUNTS },
  { key: "leco", name: "Lanka Electricity Company (LECO)", short: "LECO", code: "LECO", category: "utilities", brand: "leco", input: "account", inputLabel: "LECO account number", inputHint: "Account number on your bill", minAmount: 50, maxAmount: 500000, quickAmounts: BILL_AMOUNTS },
  { key: "water", name: "National Water Supply (NWSDB)", short: "Water Board", code: "NWSD", category: "utilities", brand: "water", input: "account", inputLabel: "Water account number", inputHint: "Account number on your bill", minAmount: 50, maxAmount: 500000, quickAmounts: BILL_AMOUNTS },

  // ---- Fixed line / Internet ----
  { key: "slt-prepaid", name: "Sri Lanka Telecom - Prepaid", short: "SLT", plan: "Prepaid", code: "SLTP", category: "internet", brand: "slt", input: "account", inputLabel: "SLT phone / account number", inputHint: "e.g. 0112345678", minAmount: 50, maxAmount: 100000, quickAmounts: BILL_AMOUNTS },
  { key: "slt-postpaid", name: "Sri Lanka Telecom - Postpaid", short: "SLT", plan: "Postpaid", code: "SLTB", category: "internet", brand: "slt", input: "account", inputLabel: "SLT phone / account number", inputHint: "e.g. 0112345678", minAmount: 50, maxAmount: 200000, quickAmounts: BILL_AMOUNTS },
  { key: "slt-fiber", name: "SLT Fiber", short: "SLT Fiber", code: "SLTB", category: "internet", brand: "sltfibre", input: "account", inputLabel: "SLT phone / account number", inputHint: "e.g. 0112345678", minAmount: 50, maxAmount: 200000, quickAmounts: BILL_AMOUNTS },
  { key: "slt-megaline", name: "SLT MegaLine", short: "MegaLine", code: "SLTB", category: "internet", brand: "smarthome", input: "account", inputLabel: "SLT phone / account number", inputHint: "e.g. 0112345678", minAmount: 50, maxAmount: 200000, quickAmounts: BILL_AMOUNTS },
  { key: "slt-citylink", name: "SLT CityLink", short: "CityLink", code: "SLTB", category: "internet", brand: "sltcitylink", input: "account", inputLabel: "SLT phone / account number", inputHint: "e.g. 0112345678", minAmount: 50, maxAmount: 200000, quickAmounts: BILL_AMOUNTS },
  { key: "dialog-broadband-prepaid", name: "Dialog 4G Broadband - Prepaid", short: "Dialog 4G", plan: "Prepaid", code: "HBBP", category: "internet", brand: "dialog", input: "account", inputLabel: "Broadband number", inputHint: "Your Dialog 4G number", minAmount: 50, maxAmount: 50000, quickAmounts: BILL_AMOUNTS },
  { key: "dialog-broadband-postpaid", name: "Dialog 4G Broadband - Postpaid", short: "Dialog 4G", plan: "Postpaid", code: "HBBB", category: "internet", brand: "dialog", input: "account", inputLabel: "Broadband number", inputHint: "Your Dialog 4G number", minAmount: 50, maxAmount: 200000, quickAmounts: BILL_AMOUNTS },
  { key: "dialog-lte", name: "Dialog FixedLine LTE", short: "Dialog LTE", code: "HBB", category: "internet", brand: "dialog", input: "account", inputLabel: "Fixed line number", inputHint: "e.g. 0112345678", minAmount: 50, maxAmount: 200000, quickAmounts: BILL_AMOUNTS },

  // ---- Television ----
  { key: "dialog-tv-prepaid", name: "Dialog TV - Prepaid", short: "Dialog TV", plan: "Prepaid", code: "DTVP", category: "tv", brand: "dialogtv", input: "account", inputLabel: "Dialog TV account number", inputHint: "Account number on your card", minAmount: 50, maxAmount: 50000, quickAmounts: BILL_AMOUNTS },
  { key: "dialog-tv-postpaid", name: "Dialog TV - Postpaid", short: "Dialog TV", plan: "Postpaid", code: "DTVB", category: "tv", brand: "dialogtv", input: "account", inputLabel: "Dialog TV account number", inputHint: "Account number on your bill", minAmount: 50, maxAmount: 100000, quickAmounts: BILL_AMOUNTS },
  { key: "peo-tv", name: "PEO TV", short: "PEO TV", code: "SLTB", category: "tv", brand: "peotv", input: "account", inputLabel: "SLT phone / account number", inputHint: "e.g. 0112345678", minAmount: 50, maxAmount: 100000, quickAmounts: BILL_AMOUNTS },

  // ---- Wallets ----
  { key: "ezcash", name: "eZ Cash Top-up", short: "eZ Cash", code: "EZCT", category: "wallet", brand: "ezcash", ...MOBILE_IN, inputLabel: "eZ Cash mobile number", minAmount: 100, maxAmount: 50000, quickAmounts: [500, 1000, 2000, 5000] },
  { key: "mcash", name: "mCash Top-up", short: "mCash", code: "MCAT", category: "wallet", brand: "mcash", ...MOBILE_IN, inputLabel: "mCash mobile number", minAmount: 100, maxAmount: 50000, quickAmounts: [500, 1000, 2000, 5000] },

  // ---- Drivers ----
  { key: "pickme-driver", name: "PickMe Driver", short: "PickMe", code: "PCME", category: "driver", brand: "pickme", input: "account", inputLabel: "Driver ID / registered mobile", inputHint: "As registered with PickMe", minAmount: 100, maxAmount: 100000, quickAmounts: [500, 1000, 2000, 5000] },
  { key: "uber-eats-driver", name: "Uber Eats Driver", short: "Uber Eats", code: "UBEA", category: "driver", brand: "ubereats", input: "account", inputLabel: "Driver ID / registered mobile", inputHint: "As registered with Uber Eats", minAmount: 100, maxAmount: 100000, quickAmounts: [500, 1000, 2000, 5000] },
  { key: "uber-driver", name: "Uber Taxi Driver", short: "Uber", code: "UBTX", category: "driver", brand: "uber", input: "account", inputLabel: "Driver ID / registered mobile", inputHint: "As registered with Uber", minAmount: 100, maxAmount: 100000, quickAmounts: [500, 1000, 2000, 5000] },
];

export function getProvider(key: string): Provider | undefined {
  return PROVIDERS.find((p) => p.key === key);
}

export function providersIn(category: CategoryId): Provider[] {
  return PROVIDERS.filter((p) => p.category === category);
}

export function getCategory(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id)!;
}

/** Strip spaces/dashes and turn +94 / 94 into a leading 0. */
export function normalizeMobile(raw: string): string {
  let n = raw.replace(/[\s\-()]/g, "");
  if (n.startsWith("+94")) n = "0" + n.slice(3);
  else if (n.startsWith("94") && n.length === 11) n = "0" + n.slice(2);
  return n;
}

export function isValidMobile(n: string): boolean {
  return /^07\d{8}$/.test(n);
}

export function normalizeAccount(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export function isValidAccount(n: string): boolean {
  return /^[A-Z0-9/\-]{4,25}$/.test(n);
}

/** Guess the mobile network from a Sri Lankan number prefix. Only a hint: numbers can be ported. */
export function guessMobileBrand(number: string): string | null {
  const n = normalizeMobile(number);
  if (n.length < 3) return null;
  const p = n.slice(0, 3);
  if (["077", "076", "074"].includes(p)) return "dialog";
  if (["071", "070"].includes(p)) return "mobitel";
  if (["078", "072"].includes(p)) return "hutch";
  if (p === "075") return "airtel";
  return null;
}

export function validateTarget(provider: Provider, raw: string): { ok: true; value: string } | { ok: false; error: string } {
  if (provider.input === "mobile") {
    const v = normalizeMobile(raw);
    if (!isValidMobile(v)) return { ok: false, error: "Enter a valid mobile number like 0771234567" };
    return { ok: true, value: v };
  }
  const v = normalizeAccount(raw);
  if (!isValidAccount(v)) return { ok: false, error: "Enter a valid account number (letters, numbers, / or -)" };
  return { ok: true, value: v };
}
