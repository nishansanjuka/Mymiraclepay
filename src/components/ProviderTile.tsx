import { BRANDS } from "@/lib/providers";

export function BrandMark({ brand, size = "md" }: { brand: string; size?: "sm" | "md" | "lg" }) {
  const b = BRANDS[brand] ?? { bg: "#001749", fg: "#fff", mark: "?" };
  const dim = size === "lg" ? "h-14 w-14 text-lg" : size === "sm" ? "h-9 w-9 text-xs" : "h-11 w-11 text-sm";
  return (
    <span
      aria-hidden
      className={`${dim} inline-flex shrink-0 items-center justify-center rounded-2xl font-extrabold tracking-tight shadow-sm ring-1 ring-black/5`}
      style={{ background: `linear-gradient(135deg, ${b.bg}, ${b.bg}dd)`, color: b.fg }}
    >
      {b.mark}
    </span>
  );
}
