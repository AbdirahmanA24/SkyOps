"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/ops", label: "Overview", mark: "▦" },
  { href: "/ops/flights", label: "Flights", mark: "↗" },
  { href: "/ops/aircraft", label: "Aircraft", mark: "⌖" },
  { href: "/ops/disruptions", label: "Disruptions", mark: "◇" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="ops-sidebar sticky top-0 z-10 border-b px-4 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0">
      <Link href="/" className="flex h-15 w-fit items-center gap-2.5 text-xl font-semibold tracking-tight md:h-22">
        <span aria-hidden="true" className="runway-mark" />
        <span>SkyOps</span>
      </Link>
      <p className="console-label mb-2 hidden px-2 md:block">Operations</p>
      <nav aria-label="Operations" className="grid grid-cols-4 gap-1 pb-3 md:grid-cols-1 md:gap-1.5">
        {navigation.map(({ href, label, mark }) => {
          const active = href === "/ops" ? pathname === href : pathname === href || pathname.startsWith(href + "/");

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className="ops-nav"
            >
              <span aria-hidden="true" className="hidden w-4 text-center font-mono text-base leading-none text-signal md:inline">{mark}</span>
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="console-label mt-auto mb-5 hidden items-center gap-2 border-t border-line px-2 pt-4 md:flex">
        <span aria-hidden="true" className="size-1.5 rotate-45 bg-steel" /> Simulation
      </div>
    </aside>
  );
}
