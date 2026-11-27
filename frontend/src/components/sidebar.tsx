"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/", label: "Overview" },
  { href: "/flights", label: "Flights" },
  { href: "/aircraft", label: "Aircraft" },
  { href: "/disruptions", label: "Disruptions" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 z-10 border-b border-slate-800 bg-[#0d1727] px-4 md:h-dvh md:border-r md:border-b-0 md:px-3">
      <Link href="/" className="flex h-14 w-fit items-center gap-2.5 px-1 text-xl font-semibold tracking-tight md:h-21 md:px-3">
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-blue-500 text-lg leading-none text-slate-950">&#9992;</span>
        SkyOps
      </Link>
      <nav aria-label="Operations" className="grid grid-cols-4 gap-1 pb-3 md:grid-cols-1 md:gap-1.5">
        {navigation.map(({ href, label }) => {
          const active = href === "/" ? pathname === href : pathname === href || pathname.startsWith(href + "/");

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`rounded-md border px-1 py-2.5 text-center text-xs font-medium sm:text-sm md:px-3 md:text-left ${
                active
                  ? "border-blue-400/20 bg-blue-400/10 text-blue-200"
                  : "border-transparent text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
