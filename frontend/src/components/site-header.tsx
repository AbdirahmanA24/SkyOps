import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-width flex min-h-19 items-center justify-between gap-4">
      <Link href="/" className="flex items-center gap-2.5 text-xl font-semibold tracking-tight">
        <span aria-hidden="true" className="runway-mark" /> SkyOps
      </Link>
      <nav aria-label="Site navigation" className="flex items-center gap-4 text-sm sm:gap-7">
        <Link href="/#features" className="hidden text-slate-300 hover:text-white sm:inline">Capabilities</Link>
        <Link href="/#demo" className="hidden text-slate-300 hover:text-white min-[380px]:inline">Demo</Link>
        <Link href="/login" className="ops-button">Sign in <span aria-hidden="true">↗</span></Link>
      </nav>
    </header>
  );
}
