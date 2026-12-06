import Link from "next/link";
import { BrandLink } from "@/components/brand-link";

export function SiteHeader() {
  return (
    <header className="site-width flex min-h-19 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <BrandLink />
      <nav aria-label="Site navigation" className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm min-[30rem]:w-auto sm:gap-x-7">
        <Link href="/#features" className="py-2 text-slate-300 hover:text-white">Capabilities</Link>
        <Link href="/#demo" className="py-2 text-slate-300 hover:text-white">Preview</Link>
        <Link href="/login" className="ops-button">Sign in <span aria-hidden="true">→</span></Link>
      </nav>
    </header>
  );
}
