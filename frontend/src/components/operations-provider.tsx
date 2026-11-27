"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { validateAircraft, type Aircraft } from "@/lib/aircraft";
import { applyDirectDelays, canAdjustFlight, canDelayFlight, validateDisruption, type Disruption, type DisruptionFields } from "@/lib/disruptions";
import type { Flight, FlightFields } from "@/lib/flights";

interface OperationsData {
  fleet: Aircraft[];
  flights: Flight[];
  disruptions: Disruption[];
}

interface OperationsState extends OperationsData {
  projectedFlights: Flight[];
  saveFlight: (fields: FlightFields, id?: string) => string | undefined;
  deleteFlight: (id: string) => void;
  saveAircraft: (fields: Aircraft, id?: string) => string | undefined;
  deleteAircraft: (id: string) => string | undefined;
  saveDisruption: (fields: DisruptionFields, id?: string) => string | undefined;
  resolveDisruption: (id: string) => void;
}

const OperationsContext = createContext<OperationsState | null>(null);

export function OperationsProvider({ initialData, children }: { initialData: OperationsData; children: ReactNode }) {
  const [data, setData] = useState(initialData);

  function saveFlight(fields: FlightFields, id?: string) {
    if (!data.fleet.some((aircraft) => aircraft.id === fields.aircraftId)) {
      return "Select an existing aircraft.";
    }
    const reports = data.disruptions.filter((report) => report.flightId === id);
    if (!canDelayFlight(fields) && reports.some(({ status }) => status === "Active")) {
      return "Resolve the active disruption before cancelling or completing this flight.";
    }
    if (reports.some(({ delayMinutes }) => !canAdjustFlight(fields, delayMinutes))) {
      return "The new flight times and reported delay exceed the supported date range.";
    }

    const flight = { ...fields, id: id ?? crypto.randomUUID() };
    setData((current) => ({
      ...current,
      flights: id ? current.flights.map((item) => item.id === id ? flight : item) : [...current.flights, flight],
    }));
  }

  function deleteFlight(id: string) {
    setData((current) => ({
      ...current,
      flights: current.flights.filter((flight) => flight.id !== id),
      disruptions: current.disruptions.filter((report) => report.flightId !== id),
    }));
  }

  function saveAircraft(fields: Aircraft, id?: string) {
    const result = validateAircraft(fields, data.fleet, id);
    if ("error" in result) return result.error;

    const { aircraft } = result;
    setData((current) => ({
      ...current,
      fleet: id ? current.fleet.map((item) => item.id === id ? aircraft : item) : [...current.fleet, aircraft],
    }));
  }

  function deleteAircraft(id: string) {
    if (data.flights.some((flight) => flight.aircraftId === id)) {
      return "Reassign or delete the assigned flights before deleting this aircraft.";
    }

    setData((current) => ({ ...current, fleet: current.fleet.filter((aircraft) => aircraft.id !== id) }));
  }

  function saveDisruption(fields: DisruptionFields, id?: string) {
    const existing = data.disruptions.find((report) => report.id === id);
    const error = validateDisruption(fields, data.flights, data.disruptions, existing);
    if (error) return error;

    const disruption: Disruption = existing
      ? { ...existing, ...fields }
      : { ...fields, id: crypto.randomUUID(), reportedUtc: new Date().toISOString(), status: "Active" };
    setData((current) => ({
      ...current,
      disruptions: existing
        ? current.disruptions.map((report) => report.id === existing.id ? disruption : report)
        : [disruption, ...current.disruptions],
    }));
  }

  function resolveDisruption(id: string) {
    setData((current) => ({
      ...current,
      disruptions: current.disruptions.map((report) => report.id === id ? { ...report, status: "Resolved" } : report),
    }));
  }

  return (
    <OperationsContext.Provider value={{
      ...data,
      projectedFlights: applyDirectDelays(data.flights, data.disruptions),
      saveFlight,
      deleteFlight,
      saveAircraft,
      deleteAircraft,
      saveDisruption,
      resolveDisruption,
    }}>
      {children}
    </OperationsContext.Provider>
  );
}

export function useOperations() {
  const operations = useContext(OperationsContext);
  if (!operations) throw new Error("OperationsProvider is required.");
  return operations;
}
