"use client";

import { useEffect, useState } from "react";
import { useOperations } from "@/components/operations-provider";
import type { RotationConflicts as ConflictData } from "@/lib/api";

export function RotationConflicts({ aircraftId, close }: { aircraftId: string; close: () => void }) {
  const { conflicts, flights } = useOperations();
  const [result, setResult] = useState<ConflictData | string | null>(null);
  useEffect(() => {
    let active = true;
    conflicts(aircraftId).then((data) => { if (active) setResult(data); }, (error: unknown) => {
      if (active) setResult(error instanceof Error ? error.message : "Unable to load conflicts.");
    });
    return () => { active = false; };
  }, [aircraftId, conflicts]);
  const flightNumber = (id: string) => flights.find((flight) => flight.id === id)?.number ?? id;

  return (
    <section className="mb-4 space-y-3 ops-panel p-4">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3"><h3 className="font-semibold">Scheduling conflicts for {aircraftId}</h3><button type="button" onClick={close} className="ops-button">Close</button></div>
      {result === null ? <p role="status">Checking schedule…</p> : typeof result === "string" ? <p role="alert" className="text-rose-300">{result}</p> :
        (["planned", "adjusted"] as const).map((kind) => (
          <div key={kind} className="rounded border border-line bg-console/60 p-3 text-sm">
            <h4 className="console-label mb-1">{kind} schedule</h4>
            {result[kind].length === 0 ? <p className="text-muted">No conflicts.</p> : (
              <ul className="mt-1 space-y-1 font-mono text-delay">
                {result[kind].map((item) => <li key={item.firstFlightId + ":" + item.secondFlightId}>{flightNumber(item.firstFlightId)} / {flightNumber(item.secondFlightId)} · {item.kind}</li>)}
              </ul>
            )}
          </div>
        ))
      }
    </section>
  );
}
