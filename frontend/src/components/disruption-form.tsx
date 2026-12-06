"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { canDelayFlight, disruptionCauses, type Disruption, type DisruptionCause, type DisruptionFields } from "@/lib/disruptions";
import { sortFlights, type Flight } from "@/lib/flights";

const controlClass = "mt-1.5 ops-field";

export function DisruptionForm({ report, flights, flightsHref, onSave, onCancel }: {
  report?: Disruption;
  flights: Flight[];
  flightsHref: string;
  onSave: (fields: DisruptionFields) => Promise<string | undefined>;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");
  const availableFlights = sortFlights(
    flights.filter((flight) => report?.status === "Resolved" ? flight.id === report.flightId : canDelayFlight(flight)),
    "earliest",
  );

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
    <form onSubmit={handleSubmit} noValidate aria-labelledby="disruption-form-title" className="p-5 sm:p-6">
      <h2 id="disruption-form-title" className="border-b border-line pb-3 text-xl font-semibold">
        {report ? "Edit disruption" : "Report disruption"}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="min-w-0 text-sm text-slate-300 sm:col-span-2">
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
          There are no eligible flights. <Link href={flightsHref} className="text-signal underline">View the flight schedule</Link>.
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <button type="submit" disabled={availableFlights.length === 0} className="ops-primary disabled:opacity-50">
          {report ? "Save changes" : "Submit report"}
        </button>
        <button type="button" onClick={onCancel} className="ops-button">Cancel</button>
      </div>
    </form>
  );
}
