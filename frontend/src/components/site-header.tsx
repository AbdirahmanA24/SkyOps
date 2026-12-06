import Link from "next/link";
import { BrandLink } from "@/components/brand-link";

export function SiteHeader() {
  return (
    <header className="site-width flex min-h-19 items-center justify-between gap-4">
      <BrandLink />
      <nav aria-label="Site navigation" className="flex items-center gap-4 text-sm sm:gap-7">
        <Link href="/#features" className="hidden text-slate-300 hover:text-white sm:inline">Capabilities</Link>
        <Link href="/#demo" className="hidden text-slate-300 hover:text-white min-[380px]:inline">Preview</Link>
        <Link href="/login" className="ops-button">Sign in <span aria-hidden="true">→</span></Link>
      </nav>
    </header>
  );
}
