"use client";

import { useState } from "react";
import { AircraftForm } from "@/components/aircraft-form";
import { FlightStatusBadge } from "@/components/flight-status";
import { FlightTime } from "@/components/flight-time";
import { RouteCode } from "@/components/route-code";
import { RotationConflicts } from "@/components/rotation-conflicts";
import { useOperations } from "@/components/operations-provider";
import { StatusBadge } from "@/components/status-badge";
import { aircraftStatuses, assignedFlights, selectAircraft, type Aircraft, type AircraftStatus } from "@/lib/aircraft";
import type { Flight } from "@/lib/flights";

const columns = ["Aircraft ID", "Registration", "Model", "Current location", "Operational status", "Assigned flights", "Actions"];
const controlClass = "ops-field";
const statusColors: Record<AircraftStatus, string> = {
  Available: "bg-emerald-400/10 text-emerald-300",
  "In flight": "bg-signal/10 text-signal",
  Scheduled: "bg-steel/10 text-steel",
  Maintenance: "bg-amber-400/10 text-amber-300",
};

export function AircraftManagement() {
  const { fleet, projectedFlights, inventory } = useOperations();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<AircraftStatus | "All">("All");
  const [editor, setEditor] = useState<Aircraft | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const [conflictAircraft, setConflictAircraft] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const visibleAircraft = selectAircraft(fleet, query, status);

  async function handleSave(fields: Aircraft) {
    if (!inventory) return;
    const error = await inventory.saveAircraft(fields, editor && editor !== "new" ? editor.id : undefined);
    if (error) return error;

    setNotice(`${fields.id.trim().toUpperCase()} saved.`);
    setDeleteError("");
    setEditor(null);
  }

  async function handleDelete(id: string, hasAssignments: boolean) {
    if (!inventory) return;
    if (!hasAssignments && !window.confirm(`Delete ${id} from the fleet?`)) return;

    const error = await inventory.deleteAircraft(id);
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
        {inventory && <button type="button" onClick={() => setEditor("new")} className="ops-primary">Add aircraft</button>}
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
      <section aria-labelledby="fleet" className="ops-panel">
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
          <div className="ops-scroll" role="region" aria-labelledby="fleet" tabIndex={0}>
            <table className="ops-table min-w-[52rem]" aria-labelledby="fleet">
              <thead>
                <tr>
                  {columns.map((label) => (
                    <th key={label} scope="col" className="px-2 py-3 font-medium first:pl-4 last:pr-4 sm:first:pl-5">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleAircraft.map((aircraft) => {
                  const schedule = assignedFlights(projectedFlights, aircraft.id);

                  return (
                    <tr key={aircraft.id} className="align-top">
                      <th scope="row" className="whitespace-nowrap py-3.5 pr-2 pl-4 font-mono font-semibold text-slate-100 sm:pl-5">{aircraft.id}</th>
                      <td className="px-2 py-3.5 font-mono text-xs">{aircraft.registration}</td>
                      <td className="px-2 py-3.5">
                        <p>{aircraft.model}</p>
                        <p className="mt-1 text-xs text-muted">{aircraft.turnaroundMinutes} min turnaround</p>
                      </td>
                      <td className="px-2 py-3.5 font-mono text-signal">{aircraft.location}</td>
                      <td className="px-2 py-3.5"><StatusBadge label={aircraft.status} color={statusColors[aircraft.status]} /></td>
                      <td className="px-2 py-3.5"><AssignedSchedule schedule={schedule} /></td>
                      <td className="whitespace-nowrap py-3.5 pr-4 pl-2">
                        {inventory && <button type="button" onClick={() => setEditor(aircraft)} aria-label={`Edit ${aircraft.id}`} className="mr-3 ops-action">Edit</button>}
                        <button type="button" onClick={() => setConflictAircraft(aircraft.id)} aria-label={`Conflicts for ${aircraft.id}`} className="mr-3 ops-action">Conflicts</button>
                        {inventory && <button type="button" onClick={() => handleDelete(aircraft.id, schedule.length > 0)} aria-label={`Delete ${aircraft.id}`} className="ops-action text-critical">Delete</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ops-empty">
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
      <summary className="ops-action cursor-pointer whitespace-nowrap">{schedule.length} {schedule.length === 1 ? "flight" : "flights"}</summary>
      <ol className="impact-track space-y-2 whitespace-nowrap">
        {schedule.map((flight) => (
          <li key={flight.id}>
            <div className="flex items-center gap-2 font-mono text-xs text-slate-100">{flight.number} <RouteCode origin={flight.origin} destination={flight.destination} /></div>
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
