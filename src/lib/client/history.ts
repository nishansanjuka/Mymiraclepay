"use client";

/** Payments made on this device, kept in the browser only (no account needed). */
export interface HistoryItem {
  orderId: string;
  providerKey: string;
  providerName: string;
  number: string;
  amount: number;
  createdAt: string;
}

const KEY = "mmp:history";
const MAX = 30;

export function readHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function addHistory(item: HistoryItem) {
  const list = readHistory().filter((h) => h.orderId !== item.orderId);
  list.unshift(item);
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
}

export function clearHistory() {
  localStorage.removeItem(KEY);
}

const ME = "mmp:me";
export function readMe(): { mobile?: string; email?: string; name?: string } {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(ME) || "{}");
  } catch {
    return {};
  }
}
export function saveMe(me: { mobile?: string; email?: string; name?: string }) {
  localStorage.setItem(ME, JSON.stringify(me));
}
