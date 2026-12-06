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

export interface OperationsData {
  fleet: Aircraft[];
  flights: ApiFlight[];
  disruptions: Disruption[];
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function apiOrigin() {
  const value = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!value) throw new Error("The SkyOps API URL is missing. Set NEXT_PUBLIC_API_URL and rebuild the frontend.");

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("NEXT_PUBLIC_API_URL must be a valid API origin.");
  }

  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const localFrontend = typeof window === "undefined" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  const secure = url.protocol === "https:" || (url.protocol === "http:" && loopback && localFrontend);
  if (!secure || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("NEXT_PUBLIC_API_URL must be an HTTPS origin. HTTP is allowed for local development only.");
  }

  return url.origin;
}

export async function apiRequest<T>(token: string | null, path: string, method = "GET", body?: unknown, cancellation?: AbortSignal): Promise<T> {
  const url = apiOrigin() + path;
  const timeout = AbortSignal.timeout(35_000);
  const signal = cancellation ? AbortSignal.any([cancellation, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal,
    });
  } catch {
    if (cancellation?.aborted) throw cancellation.reason;
    const reason = timeout.aborted ? "The SkyOps API timed out." : "Could not reach the SkyOps API.";
    const nextStep = method === "GET" ? " Try again shortly." : " Refresh and check whether the change was saved before retrying.";
    throw new Error(reason + nextStep);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const detail = payload?.detail;
    throw new ApiError(
      typeof detail === "string" ? detail
        : Array.isArray(detail) && typeof detail[0]?.msg === "string" ? detail[0].msg
          : `The API request failed (${response.status}).`,
      response.status,
    );
  }
  return response.status === 204 ? undefined as T : await response.json() as T;
}

export function operationsApi(token: string) {
  const request = <T,>(path: string, method?: string, body?: unknown) => apiRequest<T>(token, path, method, body);
  const resource = (collection: string, id?: string) => id ? `/${collection}/${encodeURIComponent(id)}` : `/${collection}`;

  return {
    snapshot: async (): Promise<OperationsData> => {
      const [fleet, flights, disruptions] = await Promise.all([
        request<Aircraft[]>("/aircraft"), request<ApiFlight[]>("/flights"), request<Disruption[]>("/disruptions"),
      ]);
      return { fleet, flights, disruptions };
    },
    conflicts: (id: string) => request<RotationConflicts>(resource("aircraft", id) + "/conflicts"),
    impact: (id: string) => request<string[]>(resource("disruptions", id) + "/impact"),
    adjustFlight: (id: string, times?: ScheduleTimes) => request<ApiFlight | void>(resource("flights", id) + "/schedule-adjustment", times ? "PUT" : "DELETE", times),
    saveDisruption: (fields: DisruptionFields & { status?: Disruption["status"] }, id?: string) =>
      request<Disruption>(resource("disruptions", id), id ? "PUT" : "POST", fields),
    inventory: {
      saveFlight: (fields: FlightFields, id?: string) => request<ApiFlight>(resource("flights", id), id ? "PUT" : "POST", fields),
      deleteFlight: (id: string) => request<void>(resource("flights", id), "DELETE"),
      saveAircraft: (fields: Aircraft, id?: string) => request<Aircraft>(resource("aircraft", id), id ? "PUT" : "POST", fields),
      deleteAircraft: (id: string) => request<void>(resource("aircraft", id), "DELETE"),
    },
  };
}

type OperatorApi = ReturnType<typeof operationsApi>;

export interface OperationsApi {
  snapshot: OperatorApi["snapshot"];
  conflicts: OperatorApi["conflicts"];
  impact: OperatorApi["impact"];
  adjustFlight: (...args: Parameters<OperatorApi["adjustFlight"]>) => Promise<unknown>;
  saveDisruption: (...args: Parameters<OperatorApi["saveDisruption"]>) => Promise<unknown>;
  inventory?: OperatorApi["inventory"];
}
