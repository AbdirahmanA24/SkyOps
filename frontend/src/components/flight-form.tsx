"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Aircraft } from "@/lib/aircraft";
import { flightStatuses, validateFlight, type Flight, type FlightFields, type FlightStatus } from "@/lib/flights";

const fields = [
  { name: "number", label: "Flight number", type: "text", placeholder: "SK 418" },
  { name: "origin", label: "Origin", type: "text", placeholder: "ORD" },
  { name: "destination", label: "Destination", type: "text", placeholder: "LGA" },
  { name: "departureUtc", label: "Departure (UTC)", type: "datetime-local" },
  { name: "arrivalUtc", label: "Arrival (UTC)", type: "datetime-local" },
] as const;

const inputClass = "mt-1.5 w-full min-w-0 rounded-md border border-slate-700 bg-[#0d1727] px-3 py-2 text-sm text-slate-100 scheme-dark";

export function FlightForm({ flight, fleet, onSave, onCancel }: {
  flight?: Flight;
  fleet: Aircraft[];
  onSave: (fields: FlightFields) => Promise<string | undefined>;
  onCancel: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    title.current?.focus();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = validateFlight({
      number: String(data.get("number") ?? ""),
      origin: String(data.get("origin") ?? ""),
      destination: String(data.get("destination") ?? ""),
      aircraftId: String(data.get("aircraftId") ?? ""),
      departureUtc: String(data.get("departureUtc") ?? ""),
      arrivalUtc: String(data.get("arrivalUtc") ?? ""),
      status: data.get("status") as FlightStatus,
    });

    if ("error" in result) {
      setError(result.error);
      return;
    }

    setError(await onSave(result.flight) ?? "");
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-labelledby="flight-form-title" className="mb-4 rounded-lg border border-slate-800 bg-[#101c2e] p-4 sm:p-5">
      <h2 id="flight-form-title" ref={title} tabIndex={-1} className="font-semibold">
        {flight ? `Edit ${flight.number}` : "Add flight"}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {fields.map(({ name, label, type, ...options }) => (
          <label key={name} className="min-w-0 text-sm text-slate-300">
            {label}
            <input
              className={inputClass}
              name={name}
              type={type}
              defaultValue={type === "datetime-local" ? flight?.[name].slice(0, 16) : flight?.[name]}
              required
              {...options}
            />
          </label>
        ))}
        <label className="min-w-0 text-sm text-slate-300">
          Aircraft ID
          <select name="aircraftId" defaultValue={flight?.aircraftId ?? ""} className={inputClass} required>
            <option value="" disabled>Select aircraft</option>
            {fleet.map(({ id, registration }) => <option key={id} value={id}>{id} · {registration}</option>)}
          </select>
        </label>
        <label className="text-sm text-slate-300">
          Status
          <select name="status" defaultValue={flight?.status ?? "Scheduled"} className={inputClass} required>
            {flightStatuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
      </div>
      {fleet.length === 0 && (
        <p className="mt-3 text-sm text-slate-300">
          <Link href="/aircraft" className="text-blue-300 underline">Add an aircraft</Link> before scheduling a flight.
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={fleet.length === 0} className="rounded-md bg-blue-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-blue-400 disabled:opacity-50">
          Save flight
        </button>
        <button type="button" onClick={onCancel} className="rounded-md border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800">
          Cancel
        </button>
      </div>
    </form>
  );
}
