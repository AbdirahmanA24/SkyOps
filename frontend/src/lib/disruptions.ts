import type { FlightFields } from "@/lib/flights";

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
