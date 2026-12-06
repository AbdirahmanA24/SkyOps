import Link from "next/link";
import { FlightStatusBadge } from "@/components/flight-status";
import { RouteCode } from "@/components/route-code";
import type { Disruption } from "@/lib/disruptions";
import type { Flight } from "@/lib/flights";

interface Metric {
  label: string;
  value: number;
  tone?: "neutral" | "on-time" | "delayed";
}

const metricColors = {
  neutral: "text-slate-100",
  "on-time": "text-emerald-300",
  delayed: "text-amber-300",
};

export function SummaryMetrics({ metrics }: { metrics: Metric[] }) {
  return (
    <dl aria-label="Flight and fleet metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map(({ label, value, tone = "neutral" }) => (
        <div key={label} data-tone={tone} className="ops-panel ops-metric px-4 py-4 sm:px-5">
          <dt className="console-label max-sm:pr-4">{label}</dt>
          <dd className={`mt-3 font-mono text-3xl leading-none font-semibold tracking-tight tabular-nums sm:text-4xl ${metricColors[tone]}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RecentFlights({ flights, href }: { flights: Flight[]; href: string }) {
  return (
    <section aria-labelledby="recent-flights" className="ops-panel">
      <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <h2 id="recent-flights" className="font-semibold">Recent flights</h2>
        <Link href={href} className="ops-action">All flights <span aria-hidden="true">→</span></Link>
      </div>
      <div className="ops-scroll" role="region" aria-labelledby="recent-flights" tabIndex={0}>
        <table className="ops-table min-w-[19rem]" aria-labelledby="recent-flights">
          <thead>
            <tr>
              {["Flight", "Route", "Adj. dep. (UTC)", "Status"].map((label) => (
                <th key={label} scope="col" className="px-2 py-3 font-medium first:pl-4 last:pr-4 sm:first:pl-5">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {flights.map((flight) => (
              <tr key={flight.id} className="text-slate-300">
                <th scope="row" className="whitespace-nowrap py-3 pr-2 pl-4 font-mono font-semibold text-slate-100 sm:pl-5">{flight.number}</th>
                <td className="px-2"><RouteCode origin={flight.origin} destination={flight.destination} /></td>
                <td className="px-2 font-mono tabular-nums"><time dateTime={flight.departureUtc}>{flight.departureUtc.slice(11, 16)}</time></td>
                <td className="pr-4 pl-2">
                  <FlightStatusBadge status={flight.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {flights.length === 0 && <p className="ops-empty">No flights in the schedule.</p>}
    </section>
  );
}

export function ActiveDisruptions({ disruptions, flights, href }: { disruptions: Disruption[]; flights: Flight[]; href: string }) {
  return (
    <section aria-labelledby="active-disruptions" className="ops-panel">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
        <h2 id="active-disruptions" className="font-semibold">Active disruptions</h2>
        <span className="rounded border border-delay/25 bg-delay/10 px-2 py-1 font-mono text-xs text-delay">{disruptions.length} active</span>
      </div>
      {disruptions.length ? (
        <ul className="divide-y divide-line">
          {disruptions.map(({ id, flightId, cause, delayMinutes }) => {
            const flight = flights.find((item) => item.id === flightId);
            if (!flight) return null;

            return (
              <li key={id} className="border-l-2 border-l-delay/70 px-4 py-3.5 sm:px-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">{cause}</h3>
                    <p className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1">
                      <span className="font-mono text-xs text-muted">{flight.number}</span>
                      <RouteCode origin={flight.origin} destination={flight.destination} />
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-delay">+{delayMinutes} min</span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="ops-empty">There are no active disruptions.</p>
      )}
      <div className="border-t border-line px-4 py-3 sm:px-5">
        <Link href={href} className="ops-action">All disruptions <span aria-hidden="true">→</span></Link>
      </div>
    </section>
  );
}
