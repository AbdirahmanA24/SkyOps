import Link from "next/link";
import { FlightStatusBadge } from "@/components/flight-status";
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
        <div key={label} className="rounded-lg border border-slate-800 bg-[#101c2e] px-4 py-4 sm:px-5">
          <dt className="text-sm font-medium text-slate-400">{label}</dt>
          <dd className={`mt-2 text-3xl font-semibold tabular-nums ${metricColors[tone]}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RecentFlights({ flights }: { flights: Flight[] }) {
  return (
    <section aria-labelledby="recent-flights" className="min-w-0 rounded-lg border border-slate-800 bg-[#101c2e]">
      <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <h2 id="recent-flights" className="font-semibold">Recent flights</h2>
        <Link href="/flights" className="text-sm font-medium text-blue-300 hover:underline">All flights <span aria-hidden="true">→</span></Link>
      </div>
      <div className="overflow-x-auto" role="region" aria-labelledby="recent-flights" tabIndex={0}>
        <table className="w-full min-w-[24rem] text-left text-sm" aria-labelledby="recent-flights">
          <thead className="border-y border-slate-800 bg-[#0d1727] text-xs text-slate-400">
            <tr>
              {["Flight", "Origin", "Destination", "Departure (UTC)", "Status"].map((label) => (
                <th key={label} scope="col" className="px-2 py-3 font-medium first:pl-4 last:pr-4 sm:first:pl-5">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {flights.map((flight) => (
              <tr key={flight.id} className="text-slate-300">
                <th scope="row" className="whitespace-nowrap py-3.5 pr-2 pl-4 font-semibold text-slate-100 sm:pl-5">{flight.number}</th>
                <td className="px-2">{flight.origin}</td>
                <td className="px-2">{flight.destination}</td>
                <td className="px-2 tabular-nums">{flight.departureUtc.slice(11, 16)}</td>
                <td className="pr-4 pl-2">
                  <FlightStatusBadge status={flight.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {flights.length === 0 && <p className="px-4 py-5 text-sm text-slate-400 sm:px-5">No flights in the schedule.</p>}
    </section>
  );
}

export function ActiveDisruptions({ disruptions, flights }: { disruptions: Disruption[]; flights: Flight[] }) {
  return (
    <section aria-labelledby="active-disruptions" className="rounded-lg border border-slate-800 bg-[#101c2e]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-4 sm:px-5">
        <h2 id="active-disruptions" className="font-semibold">Active disruptions</h2>
        <span className="rounded-md bg-amber-400/10 px-2 py-1 text-xs font-medium text-amber-300">{disruptions.length} active</span>
      </div>
      {disruptions.length ? (
        <ul className="divide-y divide-slate-800">
          {disruptions.map(({ id, flightId, cause, delayMinutes }) => {
            const flight = flights.find((item) => item.id === flightId);
            if (!flight) return null;

            return (
              <li key={id} className="px-4 py-4 sm:px-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-sm font-semibold">{cause}</h3>
                  <span className="font-mono text-xs text-blue-300">{flight.origin}</span>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-slate-400">{flight.number} · {delayMinutes} min delay</p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 py-4 text-sm text-slate-400 sm:px-5">There are no active disruptions.</p>
      )}
      <div className="border-t border-slate-800 px-4 py-3.5 sm:px-5">
        <Link href="/disruptions" className="text-sm font-medium text-blue-300 hover:underline">All disruptions <span aria-hidden="true">→</span></Link>
      </div>
    </section>
  );
}
