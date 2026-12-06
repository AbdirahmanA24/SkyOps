import { sortFlights, type Flight } from "@/lib/flights";

export const aircraftStatuses = ["Available", "In flight", "Scheduled", "Maintenance"] as const;
export type AircraftStatus = (typeof aircraftStatuses)[number];

export interface Aircraft {
  id: string;
  registration: string;
  model: string;
  location: string;
  status: AircraftStatus;
  turnaroundMinutes: number;
}

export function selectAircraft(fleet: Aircraft[], query: string, status: AircraftStatus | "All") {
  const search = query.trim().toUpperCase();
  return fleet.filter((aircraft) =>
    (status === "All" || aircraft.status === status) &&
    [aircraft.id, aircraft.registration, aircraft.model].some((value) => value.toUpperCase().includes(search)),
  );
}

export function assignedFlights(flights: Flight[], aircraftId: string) {
  return sortFlights(flights.filter((flight) => flight.aircraftId === aircraftId), "earliest");
}

export function countActiveAircraft(fleet: Aircraft[]) {
  return fleet.filter(({ status }) => status !== "Maintenance").length;
}
