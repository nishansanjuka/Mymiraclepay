import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <p className="text-6xl font-extrabold text-lime">404</p>
      <h1 className="mt-2 text-xl font-extrabold">Page not found</h1>
      <p className="mt-2 text-navy/60">The page or payment you&apos;re looking for doesn&apos;t exist.</p>
      <Link href="/" className="mt-6 inline-flex rounded-2xl bg-lime px-6 py-3 font-extrabold text-navy shadow-glow">Go home</Link>
    </div>
  );
}
