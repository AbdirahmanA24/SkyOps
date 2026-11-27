"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { validateAircraft, type Aircraft } from "@/lib/aircraft";
import type { Flight, FlightFields } from "@/lib/flights";

interface OperationsData {
  fleet: Aircraft[];
  flights: Flight[];
}

interface OperationsState extends OperationsData {
  saveFlight: (fields: FlightFields, id?: string) => string | undefined;
  deleteFlight: (id: string) => void;
  saveAircraft: (fields: Aircraft, id?: string) => string | undefined;
  deleteAircraft: (id: string) => string | undefined;
}

const OperationsContext = createContext<OperationsState | null>(null);

export function OperationsProvider({ initialData, children }: { initialData: OperationsData; children: ReactNode }) {
  const [data, setData] = useState(initialData);

  function saveFlight(fields: FlightFields, id?: string) {
    if (!data.fleet.some((aircraft) => aircraft.id === fields.aircraftId)) {
      return "Select an existing aircraft.";
    }

    const flight = { ...fields, id: id ?? crypto.randomUUID() };
    setData((current) => ({
      ...current,
      flights: id ? current.flights.map((item) => item.id === id ? flight : item) : [...current.flights, flight],
    }));
  }

  function deleteFlight(id: string) {
    setData((current) => ({ ...current, flights: current.flights.filter((flight) => flight.id !== id) }));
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

  return (
    <OperationsContext.Provider value={{ ...data, saveFlight, deleteFlight, saveAircraft, deleteAircraft }}>
      {children}
    </OperationsContext.Provider>
  );
}

export function useOperations() {
  const operations = useContext(OperationsContext);
  if (!operations) throw new Error("OperationsProvider is required.");
  return operations;
}
