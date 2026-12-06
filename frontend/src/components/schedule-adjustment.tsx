"use client";

import { useState, type FormEvent } from "react";
import type { ApiFlight } from "@/lib/api";
import { useOperations } from "@/components/operations-provider";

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

  const field = "mt-1 block w-full min-w-0 rounded-md border border-slate-700 bg-[#0d1727] px-3 py-2 scheme-dark";
  return (
    <form onSubmit={update} className="mb-4 space-y-3 rounded-lg border border-slate-800 bg-[#101c2e] p-4">
      <h3 className="font-semibold">Adjust schedule for {flight.number}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Departure (UTC)<input required name="departure" type="datetime-local" className={field} defaultValue={(flight.manualDepartureUtc ?? flight.departureUtc).slice(0, 16)} /></label>
        <label>Arrival (UTC)<input required name="arrival" type="datetime-local" className={field} defaultValue={(flight.manualArrivalUtc ?? flight.arrivalUtc).slice(0, 16)} /></label>
      </div>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <div className="flex flex-wrap gap-4 text-sm">
        <button disabled={pending} className="rounded-md bg-blue-500 px-3 py-2 font-semibold text-slate-950 disabled:opacity-50">Save adjustment</button>
        {flight.manualDepartureUtc && <button disabled={pending} type="button" onClick={() => update()} className="text-blue-300">Clear adjustment</button>}
        <button type="button" onClick={close}>Cancel</button>
      </div>
    </form>
  );
}
