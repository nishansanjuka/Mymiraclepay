import Image from "next/image";
import Link from "next/link";
import logo from "../../public/brand/logo.png";

export function Logo({ className = "h-10 w-auto", href = "/" }: { className?: string; href?: string | null }) {
  const img = <Image src={logo} alt="My Miracle Pay" className={className} priority />;
  return href ? (
    <Link href={href} aria-label="My Miracle Pay home" className="inline-flex shrink-0">
      {img}
    </Link>
  ) : (
    img
  );
}
