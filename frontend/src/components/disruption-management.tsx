"use client";

import { useState } from "react";
import { AffectedFlights } from "@/components/affected-flights";
import { DisruptionForm } from "@/components/disruption-form";
import { FlightStatusBadge } from "@/components/flight-status";
import { FlightTime } from "@/components/flight-time";
import { OpsDialog } from "@/components/ops-dialog";
import { useOperations } from "@/components/operations-provider";
import { StatusBadge } from "@/components/status-badge";
import { RouteCode } from "@/components/route-code";
import { TimeComparison } from "@/components/time-comparison";
import type { Disruption, DisruptionFields } from "@/lib/disruptions";

const columns = ["Affected flight", "Disruption", "Aircraft", "Projected departure (UTC)", "Downstream impact", "Actions"];

export function DisruptionManagement() {
  const { basePath, fleet, flights, projectedFlights, disruptions, saveDisruption, resolveDisruption } = useOperations();
  const [view, setView] = useState<Disruption["status"]>("Active");
  const [editor, setEditor] = useState<Disruption | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const activeCount = disruptions.filter(({ status }) => status === "Active").length;
  const visibleReports = disruptions.filter(({ status }) => status === view);

  async function handleSave(fields: DisruptionFields) {
    const editing = editor !== null && editor !== "new";
    const error = await saveDisruption(fields, editing ? editor.id : undefined);
    if (error) return error;

    if (!editing) setView("Active");
    setNotice(editing ? "Disruption updated." : "Disruption reported.");
    setEditor(null);
  }

  async function handleResolve(report: Disruption) {
    const error = await resolveDisruption(report.id);
    if (error) { setNotice(error); return; }
    if (editor && editor !== "new" && editor.id === report.id) setEditor(null);
    setNotice("Disruption resolved. The schedule was recalculated with the remaining constraints.");
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="disruption-list" className="font-semibold">Flight disruptions</h2>
        <button type="button" onClick={() => setEditor("new")} className="ops-primary">
          Report disruption
        </button>
      </div>
      {editor && (
        <OpsDialog labelId="disruption-form-title" close={() => setEditor(null)}>
          <DisruptionForm
            key={editor === "new" ? "new" : editor.id}
            report={editor === "new" ? undefined : editor}
            flights={flights}
            flightsHref={basePath + "/flights"}
            onSave={handleSave}
            onCancel={() => setEditor(null)}
          />
        </OpsDialog>
      )}
      <p role="status" className={notice ? "mb-3 text-sm text-slate-300" : "sr-only"}>{notice}</p>
      <section aria-labelledby="disruption-list" className="ops-panel">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3 sm:px-5">
          {(["Active", "Resolved"] as const).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={view === status}
              onClick={() => setView(status)}
              className={`rounded border px-3 py-2 font-mono text-xs font-semibold ${view === status ? "border-signal/40 bg-signal/10 text-signal" : "border-line text-muted hover:bg-signal/10"}`}
            >
              {status} ({status === "Active" ? activeCount : disruptions.length - activeCount})
            </button>
          ))}
        </div>
        {visibleReports.length ? (
          <div className="ops-scroll" role="region" aria-labelledby="disruption-list" tabIndex={0}>
            <p className="sticky left-0 px-4 py-2 text-xs text-muted xl:sr-only">Scroll the table to see downstream impact and actions.</p>
            <table className="ops-table min-w-[55rem]" aria-labelledby="disruption-list">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column} scope="col" className="px-2 py-3 font-medium first:pl-4 last:pr-4 sm:first:pl-5">{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleReports.map((report) => {
                  const flight = flights.find(({ id }) => id === report.flightId);
                  if (!flight) return null;

                  const aircraft = fleet.find(({ id }) => id === flight.aircraftId);
                  const projectedStatus = projectedFlights.find(({ id }) => id === flight.id)?.status ?? flight.status;
                  const active = report.status === "Active";

                  return (
                    <tr key={report.id} className="align-top">
                      <th scope="row" className={`border-l-2 py-3.5 pr-2 pl-4 text-left font-medium sm:pl-5 ${active ? "border-l-delay/70" : "border-l-transparent"}`}>
                        <div className="mb-1 whitespace-nowrap font-mono text-sm font-semibold text-slate-100">{flight.number}</div>
                        <RouteCode origin={flight.origin} destination={flight.destination} />
                        <div className="mt-2"><FlightStatusBadge status={projectedStatus} /></div>
                      </th>
                      <td className="px-2 py-3.5">
                        <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-semibold">{report.cause}</span>
                          <span className="whitespace-nowrap font-mono text-xs text-delay">+{report.delayMinutes} min</span>
                          <StatusBadge label={report.status} color={active ? "bg-amber-400/10 text-amber-300" : "bg-emerald-400/10 text-emerald-300"} />
                        </div>
                        <p className="max-w-56 break-all font-mono text-[0.625rem] text-muted" title={report.id}>{report.id}</p>
                        <p className="mt-0.5 text-[0.625rem] text-muted">Reported <FlightTime value={report.reportedUtc} /> UTC</p>
                      </td>
                      <td className="px-2 py-3.5 font-mono text-xs">
                        <div>{flight.aircraftId}</div>
                        <div className="mt-0.5 text-slate-400">{aircraft?.registration}</div>
                      </td>
                      <td className="px-2 py-3.5"><TimeComparison scheduled={flight.departureUtc} projected={flight.adjustedDepartureUtc} /></td>
                      <td className="px-2 py-3.5 text-xs">
                        {active ? <AffectedFlights reportId={report.id} /> : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="whitespace-nowrap py-3.5 pr-4 pl-2">
                        <button type="button" onClick={() => setEditor(report)} aria-label={`Edit disruption for ${flight.number}`} className="ops-action">Edit</button>
                        {active && (
                          <button type="button" onClick={() => handleResolve(report)} aria-label={`Resolve disruption for ${flight.number}`} className="ml-3 ops-action text-emerald-300">Resolve</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ops-empty">
            {view === "Active" ? "No active disruptions." : "No resolved disruptions."}
          </p>
        )}
      </section>
    </>
  );
}
