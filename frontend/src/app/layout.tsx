import type { Metadata } from "next";
import type { ReactNode } from "react";
import { OperationsProvider } from "@/components/operations-provider";
import { Sidebar } from "@/components/sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: "SkyOps",
  description: "Airline operations and flight disruption simulation.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans text-slate-100 antialiased">
        <a href="#operations-content" className="sr-only z-20 rounded bg-signal px-4 py-2 font-semibold text-console focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
        <div className="min-h-screen md:grid md:grid-cols-[13rem_minmax(0,1fr)]">
          <Sidebar />
          <main id="operations-content" className="mx-auto min-w-0 w-full max-w-[96rem] px-4 pb-10 sm:px-6 lg:px-8">
            <OperationsProvider>
              {children}
            </OperationsProvider>
          </main>
        </div>
      </body>
    </html>
  );
}
