"use client";

import { useState } from "react";
import { DisruptionForm } from "@/components/disruption-form";
import { FlightTime } from "@/components/flight-time";
import { useOperations } from "@/components/operations-provider";
import { StatusBadge } from "@/components/status-badge";
import { adjustedDeparture, potentiallyAffectedFlights, type Disruption, type DisruptionFields } from "@/lib/disruptions";
import type { Flight } from "@/lib/flights";

const columns = ["Disruption ID", "Affected flight", "Aircraft", "Cause", "Delay", "Reported (UTC)", "Status", "Departure (UTC)", "Potentially affected", "Actions"];

export function DisruptionManagement() {
  const { fleet, flights, disruptions, saveDisruption, resolveDisruption } = useOperations();
  const [view, setView] = useState<Disruption["status"]>("Active");
  const [editor, setEditor] = useState<Disruption | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const activeCount = disruptions.filter(({ status }) => status === "Active").length;
  const visibleReports = disruptions.filter(({ status }) => status === view);

  function handleSave(fields: DisruptionFields) {
    const editing = editor !== null && editor !== "new";
    const error = saveDisruption(fields, editing ? editor.id : undefined);
    if (error) return error;

    if (!editing) setView("Active");
    setNotice(editing ? "Disruption updated." : "Disruption reported.");
    setEditor(null);
  }

  function handleResolve(report: Disruption) {
    resolveDisruption(report.id);
    if (editor && editor !== "new" && editor.id === report.id) setEditor(null);
    setNotice("Disruption resolved. Its simulated delay was removed from the flight schedule.");
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="disruption-list" className="font-semibold">Flight disruptions</h2>
        <button type="button" onClick={() => setEditor("new")} className="rounded-md bg-blue-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-blue-400">
          Report disruption
        </button>
      </div>
      {editor && (
        <DisruptionForm
          key={editor === "new" ? "new" : editor.id}
          report={editor === "new" ? undefined : editor}
          flights={flights}
          onSave={handleSave}
          onCancel={() => setEditor(null)}
        />
      )}
      <p role="status" className={notice ? "mb-3 text-sm text-slate-300" : "sr-only"}>{notice}</p>
      <section aria-labelledby="disruption-list" className="min-w-0 rounded-lg border border-slate-800 bg-[#101c2e]">
        <div className="flex flex-wrap items-center gap-2 p-4 sm:px-5">
          {(["Active", "Resolved"] as const).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={view === status}
              onClick={() => setView(status)}
              className={`rounded-md border px-3 py-1.5 text-sm font-medium ${view === status ? "border-blue-400/20 bg-blue-400/10 text-blue-200" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}
            >
              {status} ({status === "Active" ? activeCount : disruptions.length - activeCount})
            </button>
          ))}
        </div>
        {visibleReports.length ? (
          <div className="overflow-x-auto" role="region" aria-labelledby="disruption-list" tabIndex={0}>
            <table className="w-full min-w-[67rem] text-left text-sm" aria-labelledby="disruption-list">
              <thead className="border-y border-slate-800 bg-[#0d1727] text-xs text-slate-400">
                <tr>
                  {columns.map((column) => (
                    <th key={column} scope="col" className="px-2 py-3 font-medium first:pl-4 last:pr-4 sm:first:pl-5">{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {visibleReports.map((report) => {
                  const flight = flights.find(({ id }) => id === report.flightId);
                  if (!flight) return null;

                  const aircraft = fleet.find(({ id }) => id === flight.aircraftId);
                  const active = report.status === "Active";

                  return (
                    <tr key={report.id} className="align-top">
                      <th scope="row" className="max-w-32 py-3.5 pr-2 pl-4 font-mono text-xs font-medium break-all text-slate-100 sm:pl-5">{report.id}</th>
                      <td className="px-2 py-3.5">
                        <div className="whitespace-nowrap font-semibold text-slate-100">{flight.number}</div>
                        <div className="mt-0.5 whitespace-nowrap text-xs text-slate-400">{flight.origin} → {flight.destination}</div>
                      </td>
                      <td className="px-2 py-3.5 font-mono text-xs">
                        <div>{flight.aircraftId}</div>
                        <div className="mt-0.5 text-slate-400">{aircraft?.registration}</div>
                      </td>
                      <td className="px-2 py-3.5">{report.cause}</td>
                      <td className="whitespace-nowrap px-2 py-3.5 tabular-nums">{report.delayMinutes} min</td>
                      <td className="px-2 py-3.5 text-xs"><FlightTime value={report.reportedUtc} /></td>
                      <td className="px-2 py-3.5">
                        <StatusBadge label={report.status} color={active ? "bg-amber-400/10 text-amber-300" : "bg-emerald-400/10 text-emerald-300"} />
                      </td>
                      <td className="px-2 py-3.5 text-xs">
                        <div className="text-slate-400">Original <FlightTime value={flight.departureUtc} /></div>
                        <div className="mt-1">Adjusted <FlightTime value={adjustedDeparture(flight, report.delayMinutes)} /></div>
                      </td>
                      <td className="px-2 py-3.5 text-xs">
                        {active ? <PotentialFlights flights={potentiallyAffectedFlights(flights, flight)} /> : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4 pl-2">
                        <button type="button" onClick={() => setEditor(report)} aria-label={`Edit disruption for ${flight.number}`} className="text-blue-300 hover:underline">Edit</button>
                        {active && (
                          <button type="button" onClick={() => handleResolve(report)} aria-label={`Resolve disruption for ${flight.number}`} className="ml-3 text-emerald-300 hover:underline">Resolve</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="border-t border-slate-800 px-4 py-6 text-sm text-slate-400 sm:px-5">
            {view === "Active" ? "No active disruptions." : "No resolved disruptions."}
          </p>
        )}
      </section>
    </>
  );
}

function PotentialFlights({ flights }: { flights: Flight[] }) {
  if (!flights.length) return <span className="text-slate-400">None</span>;

  return (
    <details>
      <summary className="cursor-pointer whitespace-nowrap text-blue-300">{flights.length} potential</summary>
      <p className="mt-2 text-slate-400">Later flights on the same aircraft. No downstream delays have been confirmed.</p>
      <ol className="mt-2 space-y-2">
        {flights.map((flight) => (
          <li key={flight.id} className="border-l border-slate-700 pl-2">
            <div className="whitespace-nowrap text-slate-100">{flight.number} · {flight.origin} → {flight.destination}</div>
            <div className="mt-0.5 text-slate-400"><FlightTime value={flight.departureUtc} /> UTC</div>
          </li>
        ))}
      </ol>
    </details>
  );
}
