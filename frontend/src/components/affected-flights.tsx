"use client";

import { useEffect, useState } from "react";
import { useOperations } from "@/components/operations-provider";
import { FlightTime } from "@/components/flight-time";
import { RouteCode } from "@/components/route-code";

export function AffectedFlights({ reportId }: { reportId: string }) {
  const { impact, flights } = useOperations();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<string[] | string | null>(null);
  useEffect(() => {
    if (!open) return;
    let active = true;
    impact(reportId).then((ids) => { if (active) setResult(ids); }, (error: unknown) => {
      if (active) setResult(error instanceof Error ? error.message : "Unable to load affected flights.");
    });
    return () => { active = false; };
  }, [open, impact, reportId]);

  return (
    <details className="min-w-36" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="ops-action cursor-pointer whitespace-nowrap">{open ? "Downstream impact" : "View impact"}</summary>
      {result === null ? <p role="status" className="mt-2 text-muted">Checking downstream flights…</p> : typeof result === "string" ? <p role="alert" className="mt-2 text-critical">{result}</p> :
        result.length === 0 ? <p className="mt-2 text-muted">No downstream delay from this report.</p> : (
          <ul className="impact-track space-y-3">
            {result.map((id) => {
              const flight = flights.find((item) => item.id === id);
              return flight && (
                <li key={id}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono font-semibold">
                    {flight.number} <RouteCode origin={flight.origin} destination={flight.destination} />
                  </div>
                  <p className="mt-1 text-muted">Projected <span className="font-mono text-signal"><FlightTime value={flight.adjustedDepartureUtc} /></span> UTC</p>
                </li>
              );
            })}
          </ul>
        )
      }
    </details>
  );
}
