import Link from "next/link";
import { Logo } from "./Logo";
import { SITE } from "@/lib/site";
import { Mail, MapPin, Phone } from "lucide-react";

export function Footer() {
  return (
    <footer className="print:hidden mt-16 bg-navy text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo variant="dark" className="h-16 w-auto" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
            Reloads and bill payments for every major provider in Sri Lanka, in one simple place.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-lime">Company</h3>
          <ul className="mt-3 space-y-2 text-sm text-white/75">
            <li><Link className="hover:text-white" href="/about">About us</Link></li>
            <li><Link className="hover:text-white" href="/pay">All services</Link></li>
            <li><Link className="hover:text-white" href="/track">Track a payment</Link></li>
            <li><Link className="hover:text-white" href="/privacy">Privacy policy</Link></li>
            <li><Link className="hover:text-white" href="/refund-policy">Refund policy</Link></li>
            <li><Link className="hover:text-white" href="/terms">Terms &amp; conditions</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-lime">Support</h3>
          <ul className="mt-3 space-y-2 text-sm text-white/75">
            <li>
              <a className="inline-flex items-center gap-2 hover:text-white" href={SITE.phoneHref}>
                <Phone className="h-4 w-4" /> {SITE.phone}
              </a>
            </li>
            <li>
              <a className="inline-flex items-center gap-2 hover:text-white" href={`mailto:${SITE.email}`}>
                <Mail className="h-4 w-4" /> {SITE.email}
              </a>
            </li>
            <li className="inline-flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" /> {SITE.address}
            </li>
            <li><Link className="hover:text-white" href="/help">Help & FAQ</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 text-xs text-white/50 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE.name}. All rights reserved.</p>
          <p>{SITE.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
