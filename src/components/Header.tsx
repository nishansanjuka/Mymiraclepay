import Link from "next/link";
import { Logo } from "./Logo";
import { SITE } from "@/lib/site";
import { Phone } from "lucide-react";

const NAV = [
  { href: "/pay", label: "Pay bills" },
  { href: "/track", label: "Track payment" },
  { href: "/history", label: "My payments" },
  { href: "/about", label: "About" },
  { href: "/help", label: "Help" },
];

export function Header() {
  return (
    <header className="print:hidden sticky top-0 z-40 border-b border-navy/5 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo className="h-8 w-auto sm:h-9" />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-full px-4 py-2 text-sm font-semibold text-navy/70 transition hover:bg-navy/5 hover:text-navy"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a
            href={SITE.phoneHref}
            className="inline-flex items-center gap-2 rounded-full bg-navy/5 px-3 py-2 text-xs font-semibold text-navy md:px-4 md:text-sm"
            aria-label={`Call support ${SITE.phone}`}
          >
            <Phone className="h-4 w-4 text-lime-600" />
            <span className="hidden sm:inline">{SITE.phone}</span>
            <span className="sm:hidden">Help</span>
          </a>
          <Link
            href="/pay"
            className="hidden rounded-full bg-lime px-5 py-2.5 text-sm font-bold text-navy shadow-glow transition hover:bg-lime-400 md:inline-flex"
          >
            Pay now
          </Link>
        </div>
      </div>
    </header>
  );
}
