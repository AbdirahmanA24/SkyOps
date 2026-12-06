import type { Metadata } from "next";
import { LoginScreen } from "@/components/login-screen";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Sign in | SkyOps" };

const destinations = new Set(["/ops", "/ops/flights", "/ops/aircraft", "/ops/disruptions"]);

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const destination = typeof next === "string" && destinations.has(next) ? next : "/ops";

  return (
    <>
      <SiteHeader />
      <main className="site-width pb-12"><LoginScreen destination={destination} /></main>
    </>
  );
}
