"use client";

import { useState } from "react";
import { FlightForm } from "@/components/flight-form";
import { useOperations } from "@/components/operations-provider";
import { FlightStatusBadge } from "@/components/flight-status";
import { FlightTime } from "@/components/flight-time";
import { ScheduleAdjustment } from "@/components/schedule-adjustment";
import { flightStatuses, selectFlights, type DepartureOrder, type Flight, type FlightFields, type FlightStatus } from "@/lib/flights";

const controlClass = "w-full min-w-0 rounded-md border border-slate-700 bg-[#0d1727] px-3 py-2 text-sm text-slate-100 scheme-dark";
const columns = ["Flight", "Origin", "Destination", "Aircraft ID", "Projected departure (UTC)", "Projected arrival (UTC)", "Status", "Actions"];

export function FlightSchedule() {
  const { fleet, flights, projectedFlights, disruptions, saveFlight, deleteFlight } = useOperations();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<FlightStatus | "All">("All");
  const [order, setOrder] = useState<DepartureOrder>("earliest");
  const [editor, setEditor] = useState<Flight | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const adjustingFlight = flights.find(({ id }) => id === adjustingId);
  const visibleFlights = selectFlights(projectedFlights, query, status, order);

  async function handleSave(fields: FlightFields) {
    const error = await saveFlight(fields, editor && editor !== "new" ? editor.id : undefined);
    if (error) return error;
    setNotice(`${fields.number} saved.`);
    setEditor(null);
  }

  async function handleDelete(flight: Flight) {
    const hasReports = disruptions.some(({ flightId }) => flightId === flight.id);
    const message = hasReports
      ? `Delete ${flight.number} and its disruption reports?`
      : `Delete ${flight.number} from the flight schedule?`;
    if (!window.confirm(message)) return;

    const error = await deleteFlight(flight.id);
    if (error) { setNotice(error); return; }
    if (editor && editor !== "new" && editor.id === flight.id) setEditor(null);
    setNotice(`${flight.number} deleted.`);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="flight-schedule" className="font-semibold">Flight schedule</h2>
        <button type="button" onClick={() => { setAdjustingId(null); setEditor("new"); }} className="rounded-md bg-blue-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-blue-400">
          Add flight
        </button>
      </div>
      {editor && <FlightForm key={editor === "new" ? "new" : editor.id} flight={editor === "new" ? undefined : editor} fleet={fleet} onSave={handleSave} onCancel={() => setEditor(null)} />}
      {adjustingFlight && <ScheduleAdjustment key={adjustingFlight.id} flight={adjustingFlight} close={() => setAdjustingId(null)} />}
      <p role="status" className={notice ? "mb-3 text-sm text-slate-300" : "sr-only"}>{notice}</p>
      <section aria-labelledby="flight-schedule" className="min-w-0 rounded-lg border border-slate-800 bg-[#101c2e]">
        <div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_minmax(0,10rem)] sm:px-5">
          <label className="grid gap-1.5 text-sm text-slate-300">
            Search flights
            <input className={controlClass} type="search" placeholder="Flight number or airport code" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm text-slate-300">
            Flight status
            <select className={controlClass} value={status} onChange={(event) => setStatus(event.target.value as FlightStatus | "All")}>
              <option value="All">All statuses</option>
              {flightStatuses.map((value) => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm text-slate-300">
            Departure order
            <select className={controlClass} value={order} onChange={(event) => setOrder(event.target.value as DepartureOrder)}>
              <option value="earliest">Earliest first</option>
              <option value="latest">Latest first</option>
            </select>
          </label>
        </div>
        {visibleFlights.length ? (
          <div className="overflow-x-auto" role="region" aria-labelledby="flight-schedule" aria-describedby="flight-table-scroll" tabIndex={0}>
            <p id="flight-table-scroll" className="sticky left-0 px-4 pb-3 text-xs text-slate-400 sm:px-5 xl:sr-only">
              Scroll the table to see flight times and actions.
            </p>
            <table className="w-full min-w-[50rem] text-left text-sm" aria-labelledby="flight-schedule">
              <thead className="border-y border-slate-800 bg-[#0d1727] text-xs text-slate-400">
                <tr>
                  {columns.map((label) => (
                    <th key={label} scope="col" className="px-2 py-3 font-medium first:pl-4 last:pr-4 sm:first:pl-5">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {visibleFlights.map((flight) => {
                  const scheduledFlight = flights.find(({ id }) => id === flight.id) ?? flight;

                  return (
                    <tr key={flight.id}>
                      <th scope="row" className="whitespace-nowrap py-3.5 pr-2 pl-4 font-semibold text-slate-100 sm:pl-5">{flight.number}</th>
                      <td className="px-2">{flight.origin}</td>
                      <td className="px-2">{flight.destination}</td>
                      <td className="px-2 font-mono text-xs">{flight.aircraftId}</td>
                      <td className="px-2">
                        <FlightTime value={flight.departureUtc} />
                        {flight.departureUtc !== scheduledFlight.departureUtc && (
                          <div className="mt-0.5 text-xs text-slate-400">Scheduled <FlightTime value={scheduledFlight.departureUtc} /></div>
                        )}
                      </td>
                      <td className="px-2">
                        <FlightTime value={flight.arrivalUtc} />
                        {flight.arrivalUtc !== scheduledFlight.arrivalUtc && (
                          <div className="text-xs text-slate-400">Scheduled <FlightTime value={scheduledFlight.arrivalUtc} /></div>
                        )}
                      </td>
                      <td className="px-2">
                        <FlightStatusBadge status={flight.status} />
                        {Date.parse(flight.departureUtc) > Date.parse(scheduledFlight.departureUtc) && (
                          <div className="text-xs text-amber-300">
                            +{Math.ceil((Date.parse(flight.departureUtc) - Date.parse(scheduledFlight.departureUtc)) / 60_000)} min
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap pr-4 pl-2">
                        <button type="button" onClick={() => { setAdjustingId(null); setEditor(scheduledFlight); }} aria-label={`Edit ${flight.number}`} className="mr-3 text-blue-300 hover:underline">Edit</button>
                        <button type="button" onClick={() => { setEditor(null); setAdjustingId(flight.id); }} aria-label={`Adjust ${flight.number}`} className="mr-3 text-blue-300 hover:underline">Adjust</button>
                        <button type="button" onClick={() => handleDelete(flight)} aria-label={`Delete ${flight.number}`} className="text-rose-300 hover:underline">Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="border-t border-slate-800 px-4 py-6 text-sm text-slate-400 sm:px-5">
            {flights.length ? "No flights match your search and filters." : "No flights in the schedule. Add a flight to get started."}
          </p>
        )}
      </section>
    </>
  );
}
