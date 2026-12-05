import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { env } from "./env";

const COOKIE = "mmp_admin";
const TTL_MS = 12 * 60 * 60 * 1000;

function sign(value: string) {
  return crypto.createHmac("sha256", env.sessionSecret).update(value).digest("hex");
}

function safeEqual(a: string, b: string) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkPassword(pw: string): boolean {
  return env.adminPassword.length >= 10 && safeEqual(pw, env.adminPassword);
}

export async function startSession() {
  const exp = String(Date.now() + TTL_MS);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    secure: env.siteUrl.startsWith("https:"),
    sameSite: "strict",
    path: "/admin",
    maxAge: TTL_MS / 1000,
  });
}

export async function endSession() {
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
}

export async function isAdmin(): Promise<boolean> {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig || !safeEqual(sig, sign(exp))) return false;
  return Number(exp) > Date.now();
}
