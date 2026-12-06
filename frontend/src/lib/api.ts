import type { Aircraft } from "@/lib/aircraft";
import type { Disruption, DisruptionFields } from "@/lib/disruptions";
import type { Flight, FlightFields } from "@/lib/flights";

export interface ApiFlight extends Flight {
  adjustedDepartureUtc: string;
  adjustedArrivalUtc: string;
  manualDepartureUtc: string | null;
  manualArrivalUtc: string | null;
}

export interface ScheduleTimes {
  departureUtc: string;
  arrivalUtc: string;
}

export interface ScheduleConflict {
  firstFlightId: string;
  secondFlightId: string;
  kind: "Overlap" | "Insufficient turnaround";
}

export interface RotationConflicts {
  planned: ScheduleConflict[];
  adjusted: ScheduleConflict[];
}

const baseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export async function apiRequest<T>(token: string, path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(baseUrl + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const detail = payload?.detail;
    throw new Error(
      typeof detail === "string" ? detail
        : Array.isArray(detail) && typeof detail[0]?.msg === "string" ? detail[0].msg
          : `The API request failed (${response.status}).`,
    );
  }
  return response.status === 204 ? undefined as T : await response.json() as T;
}

export function operationsApi(token: string) {
  const request = <T,>(path: string, method?: string, body?: unknown) => apiRequest<T>(token, path, method, body);
  const resource = (collection: string, id?: string) => id ? `/${collection}/${encodeURIComponent(id)}` : `/${collection}`;

  return {
    flights: () => request<ApiFlight[]>("/flights"),
    fleet: () => request<Aircraft[]>("/aircraft"),
    disruptions: () => request<Disruption[]>("/disruptions"),
    conflicts: (id: string) => request<RotationConflicts>(resource("aircraft", id) + "/conflicts"),
    impact: (id: string) => request<string[]>(resource("disruptions", id) + "/impact"),
    saveFlight: (fields: FlightFields, id?: string) => request<ApiFlight>(resource("flights", id), id ? "PUT" : "POST", fields),
    deleteFlight: (id: string) => request<void>(resource("flights", id), "DELETE"),
    adjustFlight: (id: string, times?: ScheduleTimes) => request<ApiFlight | void>(resource("flights", id) + "/schedule-adjustment", times ? "PUT" : "DELETE", times),
    saveAircraft: (fields: Aircraft, id?: string) => request<Aircraft>(resource("aircraft", id), id ? "PUT" : "POST", fields),
    deleteAircraft: (id: string) => request<void>(resource("aircraft", id), "DELETE"),
    saveDisruption: (fields: DisruptionFields & { status?: Disruption["status"] }, id?: string) =>
      request<Disruption>(resource("disruptions", id), id ? "PUT" : "POST", fields),
  };
}
