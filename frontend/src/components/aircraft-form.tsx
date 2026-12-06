"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { aircraftStatuses, type Aircraft, type AircraftStatus } from "@/lib/aircraft";

const fields = [
  { name: "id", label: "Aircraft ID", placeholder: "AC-208" },
  { name: "registration", label: "Registration number", placeholder: "N208SO" },
  { name: "model", label: "Aircraft model", placeholder: "Airbus A320neo" },
  { name: "location", label: "Current location", placeholder: "ORD" },
] as const;

const inputClass = "mt-1.5 w-full min-w-0 rounded-md border border-slate-700 bg-[#0d1727] px-3 py-2 text-sm text-slate-100 scheme-dark";

export function AircraftForm({ aircraft, onSave, onCancel }: {
  aircraft?: Aircraft;
  onSave: (fields: Aircraft) => Promise<string | undefined>;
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
    const error = await onSave({
      id: String(data.get("id") ?? ""),
      registration: String(data.get("registration") ?? ""),
      model: String(data.get("model") ?? ""),
      location: String(data.get("location") ?? ""),
      status: data.get("status") as AircraftStatus,
      turnaroundMinutes: data.get("turnaround") === "" ? -1 : Number(data.get("turnaround")),
    });
    setError(error ?? "");
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-labelledby="aircraft-form-title" className="mb-4 rounded-lg border border-slate-800 bg-[#101c2e] p-4 sm:p-5">
      <h2 id="aircraft-form-title" ref={title} tabIndex={-1} className="font-semibold">
        {aircraft ? `Edit ${aircraft.id}` : "Add aircraft"}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {fields.map(({ name, label, placeholder }) => (
          <label key={name} className="min-w-0 text-sm text-slate-300">
            {label}
            <input name={name} placeholder={placeholder} defaultValue={aircraft?.[name]} className={inputClass} readOnly={name === "id" && Boolean(aircraft)} required />
          </label>
        ))}
        <label className="text-sm text-slate-300">
          Turnaround (minutes)
          <input name="turnaround" type="number" min={0} max={1440} required defaultValue={aircraft?.turnaroundMinutes ?? 45} className={inputClass} />
        </label>
        <label className="text-sm text-slate-300">
          Operational status
          <select name="status" defaultValue={aircraft?.status ?? "Available"} className={inputClass}>
            {aircraftStatuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className="rounded-md bg-blue-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-blue-400">Save aircraft</button>
        <button type="button" onClick={onCancel} className="rounded-md border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800">Cancel</button>
      </div>
    </form>
  );
}
