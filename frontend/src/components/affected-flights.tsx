"use client";

import { useEffect, useState } from "react";
import { useOperations } from "@/components/operations-provider";
import { FlightTime } from "@/components/flight-time";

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
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer whitespace-nowrap text-blue-300">View impact</summary>
      {result === null ? <p role="status">Checking downstream flights…</p> : typeof result === "string" ? <p role="alert" className="text-rose-300">{result}</p> :
        result.length === 0 ? <p className="mt-1 text-slate-400">No downstream delay from this report.</p> : (
          <ul className="mt-2 space-y-2">
            {result.map((id) => {
              const flight = flights.find((item) => item.id === id);
              return flight && <li key={id}>{flight.number} · Adjusted <FlightTime value={flight.adjustedDepartureUtc} /> UTC</li>;
            })}
          </ul>
        )
      }
    </details>
  );
}
