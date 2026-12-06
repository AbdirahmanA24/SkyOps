"use client";

import { useState, type FormEvent } from "react";
import type { ApiFlight } from "@/lib/api";
import { useOperations } from "@/components/operations-provider";
import { OpsDialog } from "@/components/ops-dialog";
import { RouteCode } from "@/components/route-code";

export function ScheduleAdjustment({ flight, close }: { flight: ApiFlight; close: () => void }) {
  const { adjustFlight } = useOperations();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function update(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const data = event ? new FormData(event.currentTarget) : null;
    setPending(true);
    const failure = await adjustFlight(flight.id, data ? {
      departureUtc: String(data.get("departure")) + ":00Z",
      arrivalUtc: String(data.get("arrival")) + ":00Z",
    } : undefined);
    setPending(false);
    if (failure) setError(failure);
    else close();
  }

  const field = "mt-1 ops-field";
  return (
    <OpsDialog labelId="schedule-adjustment-title" close={close}>
      <form onSubmit={update} aria-labelledby="schedule-adjustment-title" className="space-y-4 p-5 sm:p-6">
        <header className="border-b border-line pb-3">
          <h2 id="schedule-adjustment-title" className="text-xl font-semibold">Adjust schedule for {flight.number}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <RouteCode origin={flight.origin} destination={flight.destination} />
            <span className="font-mono text-xs text-muted">{flight.aircraftId}</span>
          </div>
        </header>
        <div className="ops-form-grid grid gap-3">
          <label className="min-w-0">Departure (UTC)<input required name="departure" type="datetime-local" className={field} defaultValue={(flight.manualDepartureUtc ?? flight.departureUtc).slice(0, 16)} /></label>
          <label className="min-w-0">Arrival (UTC)<input required name="arrival" type="datetime-local" className={field} defaultValue={(flight.manualArrivalUtc ?? flight.arrivalUtc).slice(0, 16)} /></label>
        </div>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4 text-sm">
          <button disabled={pending} className="ops-primary">{pending ? "Saving…" : "Save adjustment"}</button>
          {flight.manualDepartureUtc && <button disabled={pending} type="button" onClick={() => update()} className="ops-button">Clear adjustment</button>}
          <button type="button" onClick={close} className="ops-button">Cancel</button>
        </div>
      </form>
    </OpsDialog>
  );
}
