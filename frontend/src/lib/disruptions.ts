import { sortFlights, type Flight, type FlightFields } from "@/lib/flights";

export const disruptionCauses = ["Weather", "Mechanical issues", "Crew availability", "Airport congestion", "Other"] as const;
export type DisruptionCause = (typeof disruptionCauses)[number];

export interface Disruption {
  id: string;
  flightId: string;
  cause: DisruptionCause;
  delayMinutes: number;
  reportedUtc: string;
  status: "Active" | "Resolved";
}

export type DisruptionFields = Pick<Disruption, "flightId" | "cause" | "delayMinutes">;

export function canDelayFlight(flight: Pick<FlightFields, "status">) {
  return flight.status !== "Cancelled" && flight.status !== "Completed";
}

function addMinutes(utc: string, minutes: number) {
  return new Date(Date.parse(utc) + minutes * 60_000);
}

export function canAdjustFlight(flight: Pick<FlightFields, "arrivalUtc">, delayMinutes: number) {
  const arrival = addMinutes(flight.arrivalUtc, delayMinutes);
  return Number.isFinite(arrival.getTime()) && arrival.getUTCFullYear() <= 9999;
}

export function validateDisruption(
  fields: DisruptionFields,
  flights: Flight[],
  disruptions: Disruption[],
  existing?: Disruption,
) {
  const flight = flights.find(({ id }) => id === fields.flightId);
  if (!flight) return "Select an existing flight.";
  if (!disruptionCauses.includes(fields.cause)) return "Select a disruption cause.";
  if (!Number.isSafeInteger(fields.delayMinutes) || fields.delayMinutes < 1) {
    return "Enter a positive whole number of delay minutes.";
  }
  if (!canAdjustFlight(flight, fields.delayMinutes)) return "The delay exceeds the supported date range.";

  if (existing?.status !== "Resolved") {
    if (!canDelayFlight(flight)) return "Choose a flight that is still operating.";
    if (disruptions.some((item) => item.flightId === flight.id && item.status === "Active" && item.id !== existing?.id)) {
      return "This flight already has an active disruption. Edit that report instead.";
    }
  }
}

export function adjustedDeparture(flight: Flight, delayMinutes: number) {
  return addMinutes(flight.departureUtc, delayMinutes).toISOString();
}

export function applyDirectDelays(flights: Flight[], disruptions: Disruption[]) {
  const activeByFlight = new Map(disruptions.filter(({ status }) => status === "Active").map((report) => [report.flightId, report]));

  return flights.map((flight): Flight => {
    const disruption = activeByFlight.get(flight.id);
    if (!disruption) return flight;

    return {
      ...flight,
      departureUtc: adjustedDeparture(flight, disruption.delayMinutes),
      arrivalUtc: addMinutes(flight.arrivalUtc, disruption.delayMinutes).toISOString(),
      status: "Delayed",
    };
  });
}

export function potentiallyAffectedFlights(flights: Flight[], flight: Flight) {
  return sortFlights(flights.filter((candidate) =>
    candidate.aircraftId === flight.aircraftId &&
    candidate.departureUtc > flight.departureUtc &&
    canDelayFlight(candidate),
  ), "earliest");
}
