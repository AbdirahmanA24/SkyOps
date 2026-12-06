import Image from "next/image";
import Link from "next/link";
import { BrandLink } from "@/components/brand-link";
import { RouteCode } from "@/components/route-code";
import { SiteHeader } from "@/components/site-header";

const capabilities = [
  { title: "Flight schedules", description: "Compare scheduled and adjusted times across the network and make manual schedule changes.", symbol: "↗" },
  { title: "Aircraft rotations", description: "Follow flights assigned to each aircraft and spot conflicts between legs.", symbol: "⇄" },
  { title: "Disruption management", description: "Report an event, identify downstream delays, and see how resolution changes the schedule.", symbol: "◇" },
];

const demoFlights = [
  { number: "SK 152", origin: "MSP", destination: "ORD", scheduled: "14:10", adjusted: "14:55", impact: "+45 min · Direct" },
  { number: "SK 418", origin: "ORD", destination: "LGA", scheduled: "16:35", adjusted: "17:05", impact: "+30 min · Downstream" },
];

export default function HomePage() {
  return (
    <div className="bg-console">
      <SiteHeader />
      <main>
        <section aria-labelledby="hero-title" className="site-hero">
          <div className="site-hero-art">
            <Image
              src="/images/skyops-hero.webp"
              alt=""
              fill
              preload
              sizes="(max-width: 639px) 880px, (max-width: 1080px) 1080px, 100vw"
              className="site-hero-image"
            />
          </div>
          <div className="site-width site-hero-layout relative flex items-center">
            <div className="site-hero-copy min-w-0">
              <p className="site-kicker">Airline operations simulation</p>
              <h1 id="hero-title" className="site-hero-title mt-5 leading-[.96] font-semibold tracking-[-.065em]">
                Stay ahead of disruption.
              </h1>
              <p className="mt-6 max-w-md text-base leading-7 text-slate-200 sm:text-lg">
                Manage flight schedules and aircraft rotations, and see how a delay affects the rest of a simulated airline network.
              </p>
              <div className="mt-8 flex flex-wrap items-stretch gap-3">
                <Link href="/demo" className="site-cta site-cta-primary">Try Demo <span aria-hidden="true">→</span></Link>
                <Link href="/ops" className="site-cta">Open operations console <span aria-hidden="true">→</span></Link>
              </div>
            </div>
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="site-width py-16 sm:py-22">
          <h2 id="features-title" className="site-section-title">Manage the schedule as a network.</h2>
          <div className="mt-8 grid divide-y divide-line border-y border-line md:grid-cols-3 md:divide-x md:divide-y-0">
            {capabilities.map(({ title, description, symbol }) => (
              <article key={title} className="py-6 md:px-7 md:first:pl-0 md:last:pr-0">
                <span aria-hidden="true" className="font-mono text-xl text-signal">{symbol}</span>
                <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                <p className="mt-2 max-w-sm text-sm leading-6 text-muted">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="demo" aria-labelledby="demo-title" className="site-demo border-y border-line">
          <div className="site-width grid gap-8 py-14 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center lg:gap-12">
            <div>
              <p className="site-kicker">Simulated scenario</p>
              <h2 id="demo-title" className="site-section-title mt-3">See how a delay travels.</h2>
              <p className="mt-4 max-w-md leading-7 text-muted">
                A 45-minute weather delay out of Minneapolis leaves the same aircraft 30 minutes behind on its next departure from Chicago.
              </p>
              <Link href="/demo" className="site-cta mt-5">Try Demo <span aria-hidden="true">→</span></Link>
            </div>
            <div className="ops-panel min-w-0">
              <h3 id="demo-board" className="border-b border-line px-4 py-4 font-semibold sm:px-5">Aircraft rotation preview</h3>
              <div className="ops-scroll" role="region" aria-labelledby="demo-board" tabIndex={0}>
                <table className="ops-table min-w-[26rem]" aria-labelledby="demo-board">
                  <thead>
                    <tr>
                      {["Flight / route", "Scheduled", "Adjusted", "Impact"].map((label) => (
                        <th key={label} scope="col" className="px-3 py-3 font-medium first:pl-4 sm:first:pl-5">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {demoFlights.map((flight) => (
                      <tr key={flight.number}>
                        <th scope="row" className="px-3 py-3 pl-4 text-left sm:pl-5">
                          <span className="block font-mono text-sm">{flight.number}</span>
                          <RouteCode origin={flight.origin} destination={flight.destination} />
                        </th>
                        <td className="px-3 font-mono text-muted">{flight.scheduled}</td>
                        <td className="px-3 font-mono text-delay">{flight.adjusted}</td>
                        <td className="px-3 text-xs text-delay">{flight.impact}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-line px-4 py-3 text-xs text-muted sm:px-5">Sample data · All times UTC</p>
            </div>
          </div>
        </section>
      </main>
      <footer className="site-width flex flex-wrap items-center justify-between gap-4 py-8 text-sm">
        <BrandLink />
        <Link href="/ops" className="text-muted hover:text-white">Operations console <span aria-hidden="true">→</span></Link>
      </footer>
    </div>
  );
}
