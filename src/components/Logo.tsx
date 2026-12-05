import Image from "next/image";
import Link from "next/link";
import logo from "../../public/brand/logo.png";
import logoDark from "../../public/brand/logo-dark.png";

/** `light` = for white backgrounds (header). `dark` = for the navy footer. */
export function Logo({
  className = "h-9 w-auto",
  href = "/",
  variant = "light",
}: {
  className?: string;
  href?: string | null;
  variant?: "light" | "dark";
}) {
  const img = <Image src={variant === "dark" ? logoDark : logo} alt="My Miracle Pay" className={className} priority={variant === "light"} />;
  return href ? (
    <Link href={href} aria-label="My Miracle Pay home" className="inline-flex shrink-0">
      {img}
    </Link>
  ) : (
    img
  );
}
