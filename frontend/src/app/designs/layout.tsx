import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./designs.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function DesignsLayout({ children }: { children: ReactNode }) {
  return <div className="designs-root">{children}</div>;
}
