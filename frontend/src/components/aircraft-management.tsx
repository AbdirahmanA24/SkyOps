"use client";

import { useState } from "react";
import { AircraftForm } from "@/components/aircraft-form";
import { FlightStatusBadge } from "@/components/flight-status";
import { FlightTime } from "@/components/flight-time";
import { RotationConflicts } from "@/components/rotation-conflicts";
import { useOperations } from "@/components/operations-provider";
import { StatusBadge } from "@/components/status-badge";
import { aircraftStatuses, assignedFlights, selectAircraft, type Aircraft, type AircraftStatus } from "@/lib/aircraft";
import type { Flight } from "@/lib/flights";

const columns = ["Aircraft ID", "Registration", "Model", "Current location", "Operational status", "Assigned flights", "Actions"];
const controlClass = "w-full min-w-0 rounded-md border border-slate-700 bg-[#0d1727] px-3 py-2 text-sm text-slate-100 scheme-dark";
const statusColors: Record<AircraftStatus, string> = {
  Available: "bg-emerald-400/10 text-emerald-300",
  "In flight": "bg-cyan-400/10 text-cyan-300",
  Scheduled: "bg-blue-400/10 text-blue-300",
  Maintenance: "bg-amber-400/10 text-amber-300",
};

export function AircraftManagement() {
  const { fleet, projectedFlights, saveAircraft, deleteAircraft } = useOperations();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<AircraftStatus | "All">("All");
  const [editor, setEditor] = useState<Aircraft | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const [conflictAircraft, setConflictAircraft] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const visibleAircraft = selectAircraft(fleet, query, status);

  async function handleSave(fields: Aircraft) {
    const error = await saveAircraft(fields, editor && editor !== "new" ? editor.id : undefined);
    if (error) return error;

    setNotice(`${fields.id.trim().toUpperCase()} saved.`);
    setDeleteError("");
    setEditor(null);
  }

  async function handleDelete(id: string, hasAssignments: boolean) {
    if (!hasAssignments && !window.confirm(`Delete ${id} from the fleet?`)) return;

    const error = await deleteAircraft(id);
    if (error) {
      setNotice("");
      setDeleteError(`${id}: ${error}`);
      return;
    }

    if (editor && editor !== "new" && editor.id === id) setEditor(null);
    setDeleteError("");
    setNotice(`${id} deleted.`);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="fleet" className="font-semibold">Aircraft fleet</h2>
        <button type="button" onClick={() => setEditor("new")} className="rounded-md bg-blue-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-blue-400">Add aircraft</button>
      </div>
      {editor && (
        <AircraftForm
          key={editor === "new" ? "new" : editor.id}
          aircraft={editor === "new" ? undefined : editor}
          onSave={handleSave}
          onCancel={() => setEditor(null)}
        />
      )}
      {conflictAircraft && fleet.some(({ id }) => id === conflictAircraft) && <RotationConflicts key={conflictAircraft} aircraftId={conflictAircraft} close={() => setConflictAircraft(null)} />}
      <p role="status" className={notice ? "mb-3 text-sm text-slate-300" : "sr-only"}>{notice}</p>
      {deleteError && <p role="alert" className="mb-3 text-sm text-rose-300">{deleteError}</p>}
      <section aria-labelledby="fleet" className="min-w-0 rounded-lg border border-slate-800 bg-[#101c2e]">
        <div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)] sm:px-5">
          <label className="grid gap-1.5 text-sm text-slate-300">
            Search aircraft
            <input className={controlClass} type="search" placeholder="Aircraft ID, registration, or model" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm text-slate-300">
            Operational status
            <select className={controlClass} value={status} onChange={(event) => setStatus(event.target.value as AircraftStatus | "All")}>
              <option value="All">All statuses</option>
              {aircraftStatuses.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        {visibleAircraft.length ? (
          <div className="overflow-x-auto" role="region" aria-labelledby="fleet" tabIndex={0}>
            <table className="w-full min-w-[52rem] text-left text-sm" aria-labelledby="fleet">
              <thead className="border-y border-slate-800 bg-[#0d1727] text-xs text-slate-400">
                <tr>
                  {columns.map((label) => (
                    <th key={label} scope="col" className="px-2 py-3 font-medium first:pl-4 last:pr-4 sm:first:pl-5">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {visibleAircraft.map((aircraft) => {
                  const schedule = assignedFlights(projectedFlights, aircraft.id);

                  return (
                    <tr key={aircraft.id} className="align-top">
                      <th scope="row" className="py-3.5 pr-2 pl-4 font-semibold text-slate-100 sm:pl-5">{aircraft.id}</th>
                      <td className="px-2 py-3.5 font-mono text-xs">{aircraft.registration}</td>
                      <td className="px-2 py-3.5">{aircraft.model}</td>
                      <td className="px-2 py-3.5">{aircraft.location}</td>
                      <td className="px-2 py-3.5"><StatusBadge label={aircraft.status} color={statusColors[aircraft.status]} /></td>
                      <td className="px-2 py-3.5"><AssignedSchedule schedule={schedule} /></td>
                      <td className="whitespace-nowrap py-3.5 pr-4 pl-2">
                        <button type="button" onClick={() => setEditor(aircraft)} aria-label={`Edit ${aircraft.id}`} className="mr-3 text-blue-300 hover:underline">Edit</button>
                        <button type="button" onClick={() => setConflictAircraft(aircraft.id)} aria-label={`Conflicts for ${aircraft.id}`} className="mr-3 text-blue-300 hover:underline">Conflicts</button>
                        <button type="button" onClick={() => handleDelete(aircraft.id, schedule.length > 0)} aria-label={`Delete ${aircraft.id}`} className="text-rose-300 hover:underline">Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="border-t border-slate-800 px-4 py-6 text-sm text-slate-400 sm:px-5">
            {fleet.length ? "No aircraft match your search and filter." : "No aircraft in the fleet. Add an aircraft to get started."}
          </p>
        )}
      </section>
    </>
  );
}

function AssignedSchedule({ schedule }: { schedule: Flight[] }) {
  if (!schedule.length) return <span className="text-slate-400">No flights</span>;

  return (
    <details>
      <summary className="cursor-pointer whitespace-nowrap text-blue-300">{schedule.length} {schedule.length === 1 ? "flight" : "flights"}</summary>
      <ol className="mt-2 space-y-2 whitespace-nowrap">
        {schedule.map((flight) => (
          <li key={flight.id} className="border-l border-slate-700 pl-2">
            <div className="text-xs font-medium text-slate-100">{flight.number} · {flight.origin} → {flight.destination}</div>
            <div className="my-1 text-xs tabular-nums text-slate-400">
              <FlightTime value={flight.departureUtc} />
              <span aria-hidden="true"> → </span>
              <FlightTime value={flight.arrivalUtc} /> UTC
            </div>
            <FlightStatusBadge status={flight.status} />
          </li>
        ))}
      </ol>
    </details>
  );
}
