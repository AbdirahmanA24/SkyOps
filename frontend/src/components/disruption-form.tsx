"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { canDelayFlight, disruptionCauses, type Disruption, type DisruptionCause, type DisruptionFields } from "@/lib/disruptions";
import { sortFlights, type Flight } from "@/lib/flights";

const controlClass = "mt-1.5 w-full min-w-0 rounded-md border border-slate-700 bg-[#0d1727] px-3 py-2 text-sm text-slate-100 scheme-dark";

export function DisruptionForm({ report, flights, onSave, onCancel }: {
  report?: Disruption;
  flights: Flight[];
  onSave: (fields: DisruptionFields) => Promise<string | undefined>;
  onCancel: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState("");
  const availableFlights = sortFlights(
    flights.filter((flight) => report?.status === "Resolved" ? flight.id === report.flightId : canDelayFlight(flight)),
    "earliest",
  );

  useEffect(() => {
    title.current?.focus();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(await onSave({
      flightId: report?.status === "Resolved" ? report.flightId : String(data.get("flightId") ?? ""),
      cause: data.get("cause") as DisruptionCause,
      delayMinutes: Number(data.get("delayMinutes")),
    }) ?? "");
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-labelledby="disruption-form-title" className="mb-4 rounded-lg border border-slate-800 bg-[#101c2e] p-4 sm:p-5">
      <h2 id="disruption-form-title" ref={title} tabIndex={-1} className="font-semibold">
        {report ? "Edit disruption" : "Report disruption"}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="min-w-0 text-sm text-slate-300">
          Affected flight
          <select name="flightId" defaultValue={report?.flightId ?? ""} className={controlClass} required disabled={report?.status === "Resolved"}>
            <option value="" disabled>Select flight</option>
            {availableFlights.map((flight) => (
              <option key={flight.id} value={flight.id}>{flight.number} · {flight.origin} → {flight.destination} · {flight.aircraftId}</option>
            ))}
          </select>
        </label>
        <label className="min-w-0 text-sm text-slate-300">
          Cause
          <select name="cause" defaultValue={report?.cause ?? ""} className={controlClass} required>
            <option value="" disabled>Select cause</option>
            {disruptionCauses.map((cause) => <option key={cause}>{cause}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm text-slate-300">
          Delay (minutes)
          <input name="delayMinutes" type="number" min="1" step="1" defaultValue={report?.delayMinutes} className={controlClass} required />
        </label>
      </div>
      {availableFlights.length === 0 && (
        <p className="mt-3 text-sm text-slate-300">
          There are no eligible flights. <Link href="/flights" className="text-blue-300 underline">View the flight schedule</Link>.
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={availableFlights.length === 0} className="rounded-md bg-blue-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-blue-400 disabled:opacity-50">
          {report ? "Save changes" : "Submit report"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-md border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800">Cancel</button>
      </div>
    </form>
  );
}
