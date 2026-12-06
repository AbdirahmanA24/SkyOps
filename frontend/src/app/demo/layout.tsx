import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DemoOperationsProvider } from "@/components/operations-provider";

export const metadata: Metadata = { title: "Guest demo | SkyOps", robots: { index: false, follow: false } };

export default function DemoLayout({ children }: { children: ReactNode }) {
  return <DemoOperationsProvider>{children}</DemoOperationsProvider>;
}
