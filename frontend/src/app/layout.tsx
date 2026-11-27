import type { Metadata } from "next";
import type { ReactNode } from "react";
import { OperationsProvider } from "@/components/operations-provider";
import { Sidebar } from "@/components/sidebar";
import { initialDisruptions, initialFleet, initialFlights } from "@/data/operations";
import "./globals.css";

export const metadata: Metadata = {
  title: "SkyOps",
  description: "Airline operations and flight disruption simulation.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0a1220] font-sans text-slate-100 antialiased">
        <div className="min-h-screen md:grid md:grid-cols-[13.5rem_minmax(0,1fr)]">
          <Sidebar />
          <main className="mx-auto w-full max-w-[96rem] px-4 pb-10 sm:px-6 lg:px-9">
            <OperationsProvider initialData={{ fleet: initialFleet, flights: initialFlights, disruptions: initialDisruptions }}>
              {children}
            </OperationsProvider>
          </main>
        </div>
      </body>
    </html>
  );
}
