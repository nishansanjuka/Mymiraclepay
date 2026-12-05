export function lkr(cents: number): string {
  const v = cents / 100;
  return "Rs. " + v.toLocaleString("en-LK", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export function lkrWhole(amount: number): string {
  return "Rs. " + amount.toLocaleString("en-LK");
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-LK", {
    timeZone: "Asia/Colombo",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
