"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, endSession, isAdmin, startSession } from "@/lib/server/admin-auth";
import { fulfil } from "@/lib/server/fulfil";
import { getOrder, setStatus } from "@/lib/server/orders";
import { lk } from "@/lib/server/paymentslk";
import { rateLimit } from "@/lib/server/ratelimit";
import { headers } from "next/headers";

async function guard() {
  if (!(await isAdmin())) redirect("/admin");
}

export async function login(formData: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (!rateLimit(`admin-login:${ip}`, 5, 15 * 60_000)) redirect("/admin?error=locked");
  if (!checkPassword(String(formData.get("password") ?? ""))) redirect("/admin?error=1");
  await startSession();
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin");
}

/** Send again. A "failed" order gets a fresh ZReload reference; a "review" order reuses its reference. */
export async function retryOrder(formData: FormData) {
  await guard();
  const id = String(formData.get("id"));
  await fulfil(id, { from: ["paid", "failed", "review"] });
  revalidatePath("/admin");
}

/** After checking the ZReload portal, record the real outcome of a "review" order. */
export async function markCompleted(formData: FormData) {
  await guard();
  const id = String(formData.get("id"));
  const o = await getOrder(id);
  if (o?.kind === "reload" && ["review", "submitted", "failed"].includes(o.status)) await setStatus(id, "completed", "Marked completed by admin");
  revalidatePath("/admin");
}

export async function refundOrder(formData: FormData) {
  await guard();
  const id = String(formData.get("id"));
  const o = await getOrder(id);
  if (o?.kind !== "reload" || !o.payment_id || !["failed", "review"].includes(o.status)) return;
  try {
    await lk().refunds.create({ paymentId: o.payment_id, reason: "Reload could not be completed" }, { idempotencyKey: `refund-${o.id}` });
    await setStatus(id, "refunded", "Refunded by admin");
  } catch (e) {
    await setStatus(id, o.status, `Refund failed: ${(e as Error).message}`);
  }
  revalidatePath("/admin");
}
