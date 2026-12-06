import type { ApiFlight } from "@/lib/api";

export const flightStatuses = ["Scheduled", "On time", "Delayed", "Cancelled", "Completed"] as const;

export type FlightStatus = (typeof flightStatuses)[number];

export interface Flight {
  id: string;
  number: string;
  origin: string;
  destination: string;
  aircraftId: string;
  departureUtc: string;
  arrivalUtc: string;
  status: FlightStatus;
}

export type FlightFields = Omit<Flight, "id">;
export type DepartureOrder = "earliest" | "latest";

const flightSearchKey = (value: string) => value.toUpperCase().replace(/\s+/g, "");

export function sortFlights(flights: Flight[], order: DepartureOrder) {
  const direction = order === "earliest" ? 1 : -1;
  return flights.toSorted((a, b) => direction * a.departureUtc.localeCompare(b.departureUtc));
}

export function selectFlights(flights: Flight[], query: string, status: FlightStatus | "All", order: DepartureOrder) {
  const search = flightSearchKey(query);
  return sortFlights(flights.filter((flight) =>
    (status === "All" || flight.status === status) &&
    [flight.number, flight.origin, flight.destination].some((field) => flightSearchKey(field).includes(search)),
  ), order);
}

export function summarizeFlights(flights: Flight[]) {
  return {
    totalFlights: flights.length,
    onTimeFlights: flights.filter(({ status }) => status === "On time").length,
    scheduledFlights: flights.filter(({ status }) => status === "Scheduled").length,
    delayedFlights: flights.filter(({ status }) => status === "Delayed").length,
    recentFlights: sortFlights(flights, "latest").slice(0, 6),
  };
}

export function projectFlight(flight: ApiFlight): Flight {
  const timedStatus = flight.status === "Scheduled" || flight.status === "On time";
  const late = Date.parse(flight.adjustedDepartureUtc) > Date.parse(flight.departureUtc) ||
    Date.parse(flight.adjustedArrivalUtc) > Date.parse(flight.arrivalUtc);
  return {
    ...flight,
    departureUtc: flight.adjustedDepartureUtc,
    arrivalUtc: flight.adjustedArrivalUtc,
    status: timedStatus && late ? "Delayed" : flight.status,
  };
}

function parseUtcMinute(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;

  const date = new Date(value + ":00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 16) === value
    ? date.toISOString()
    : null;
}

export function validateFlight(fields: FlightFields): { flight: FlightFields } | { error: string } {
  const number = fields.number.trim().toUpperCase();
  const origin = fields.origin.trim().toUpperCase();
  const destination = fields.destination.trim().toUpperCase();
  const aircraftId = fields.aircraftId.trim();

  if (!number || !origin || !destination || !aircraftId || !fields.departureUtc || !fields.arrivalUtc) {
    return { error: "Fill in every flight field." };
  }
  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) {
    return { error: "Use three-letter airport codes for origin and destination." };
  }

  const departureUtc = parseUtcMinute(fields.departureUtc);
  const arrivalUtc = parseUtcMinute(fields.arrivalUtc);
  if (!departureUtc || !arrivalUtc) {
    return { error: "Enter valid UTC dates and times." };
  }
  if (arrivalUtc <= departureUtc) {
    return { error: "Arrival must be after departure." };
  }
  if (!flightStatuses.includes(fields.status)) {
    return { error: "Select a valid flight status." };
  }

  return { flight: { number, origin, destination, aircraftId, departureUtc, arrivalUtc, status: fields.status } };
}
