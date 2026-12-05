import Image from "next/image";
import { BRANDS, BRAND_LOGOS } from "@/lib/providers";

const DIM = { sm: 36, md: 44, lg: 56 } as const;

export function BrandMark({ brand, size = "md" }: { brand: string; size?: "sm" | "md" | "lg" }) {
  const px = DIM[size];
  const radius = size === "sm" ? "rounded-xl" : "rounded-2xl";
  const logo = BRAND_LOGOS[brand];
  if (logo) {
    return (
      <Image
        src={`/logos/${logo}.png`}
        alt=""
        width={px}
        height={px}
        className={`${radius} shrink-0 bg-white shadow-sm ring-1 ring-black/5`}
        style={{ width: px, height: px }}
      />
    );
  }
  const b = BRANDS[brand] ?? { bg: "#001749", fg: "#fff", mark: "?" };
  const text = size === "lg" ? "text-lg" : size === "sm" ? "text-xs" : "text-sm";
  return (
    <span
      aria-hidden
      className={`${radius} ${text} inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight shadow-sm ring-1 ring-black/5`}
      style={{ width: px, height: px, background: b.bg, color: b.fg }}
    >
      {b.mark}
    </span>
  );
}
