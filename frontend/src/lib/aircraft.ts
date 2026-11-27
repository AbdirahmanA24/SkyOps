import { sortFlights, type Flight } from "@/lib/flights";

export const aircraftStatuses = ["Available", "In flight", "Scheduled", "Maintenance"] as const;
export type AircraftStatus = (typeof aircraftStatuses)[number];

export interface Aircraft {
  id: string;
  registration: string;
  model: string;
  location: string;
  status: AircraftStatus;
}

export function validateAircraft(fields: Aircraft, fleet: Aircraft[], editingId?: string): { aircraft: Aircraft } | { error: string } {
  const id = editingId ?? fields.id.trim().toUpperCase();
  const registration = fields.registration.trim().toUpperCase();
  const model = fields.model.trim();
  const location = fields.location.trim().toUpperCase();

  if (!id || !registration || !model || !location) return { error: "Fill in every aircraft field." };
  if (!/^[A-Z0-9-]+$/.test(id)) return { error: "Use letters, numbers, or hyphens for the aircraft ID." };
  if (!/^[A-Z]{3}$/.test(location)) return { error: "Use a three-letter airport code for the current location." };
  if (!aircraftStatuses.includes(fields.status)) return { error: "Select a valid operational status." };
  if (fleet.some((aircraft) => aircraft.id === id && aircraft.id !== editingId)) {
    return { error: "That aircraft ID is already in use." };
  }
  if (fleet.some((aircraft) => aircraft.registration === registration && aircraft.id !== editingId)) {
    return { error: "That registration is already in use." };
  }

  return { aircraft: { id, registration, model, location, status: fields.status } };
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
