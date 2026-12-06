"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState } from "react";
import { BrandLink } from "@/components/brand-link";

const navigation = [
  { path: "", label: "Overview", mark: "▦" },
  { path: "/flights", label: "Flights", mark: "↗" },
  { path: "/aircraft", label: "Aircraft", mark: "⌖" },
  { path: "/disruptions", label: "Disruptions", mark: "◇" },
];

export function Sidebar({ demo = false }: { demo?: boolean }) {
  const pathname = usePathname();
  const base = demo ? "/demo" : "/ops";
  const [expanded, setExpanded] = useState(false);
  const menuId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const currentPage = navigation.find(({ path }) => pathname === base + path);

  return (
    <aside className="ops-sidebar sticky top-0 z-10 border-b px-4 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0"
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded && toggle.current?.getClientRects().length) {
          setExpanded(false);
          toggle.current.focus();
        }
      }}
    >
      <div className="flex min-h-15 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 lg:min-h-22">
        <BrandLink />
        <button ref={toggle} type="button" aria-expanded={expanded} aria-controls={menuId}
          onClick={() => setExpanded(!expanded)} className="ops-button min-h-11! lg:hidden!">
          <span>Menu</span>
          {currentPage && <span className="border-l border-line pl-2 text-muted">{currentPage.label}</span>}
          <span aria-hidden="true">{expanded ? "−" : "+"}</span>
        </button>
      </div>
      <p className="console-label mb-2 hidden px-2 lg:block">Operations</p>
      <nav id={menuId} aria-label="Operations"
        className={`${expanded ? "grid" : "hidden"} max-h-[min(50dvh,18rem)] grid-cols-2 gap-1.5 overflow-y-auto pb-3 sm:grid-cols-4 lg:grid lg:max-h-none lg:shrink-0 lg:grid-cols-1 lg:overflow-visible`}>
        {navigation.map(({ path, label, mark }) => {
          const href = base + path;
          const active = pathname === href || Boolean(path && pathname.startsWith(href + "/"));

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              onClick={() => setExpanded(false)}
              className="ops-nav"
            >
              <span aria-hidden="true" className="w-4 shrink-0 text-center font-mono text-base leading-none text-signal">{mark}</span>
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="console-label mt-auto mb-5 hidden items-center gap-2 border-t border-line px-2 pt-4 lg:flex">
        <span aria-hidden="true" className="size-1.5 rotate-45 bg-steel" /> Simulation
      </div>
    </aside>
  );
}
