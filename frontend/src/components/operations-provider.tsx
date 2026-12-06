"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Aircraft } from "@/lib/aircraft";
import { operationsApi, type ApiFlight, type RotationConflicts, type ScheduleTimes } from "@/lib/api";
import type { Disruption, DisruptionFields } from "@/lib/disruptions";
import type { Flight, FlightFields } from "@/lib/flights";
import { Sidebar } from "@/components/sidebar";
import { supabase, useSession } from "@/lib/supabase-session";

interface OperationsData {
  fleet: Aircraft[];
  flights: ApiFlight[];
  disruptions: Disruption[];
}

type Mutation = Promise<string | undefined>;

interface OperationsState extends OperationsData {
  projectedFlights: Flight[];
  saveFlight: (fields: FlightFields, id?: string) => Mutation;
  deleteFlight: (id: string) => Mutation;
  adjustFlight: (id: string, times?: ScheduleTimes) => Mutation;
  saveAircraft: (fields: Aircraft, id?: string) => Mutation;
  deleteAircraft: (id: string) => Mutation;
  saveDisruption: (fields: DisruptionFields, id?: string) => Mutation;
  resolveDisruption: (id: string) => Mutation;
  conflicts: (id: string) => Promise<RotationConflicts>;
  impact: (id: string) => Promise<string[]>;
}

const OperationsContext = createContext<OperationsState | null>(null);

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to complete the request.";
}

function LoadingOperations({ message }: { message: string }) {
  return (
    <div role="status" className="ops-panel mt-5 flex items-center gap-3 p-5 text-sm text-muted">
      <span aria-hidden="true" className="size-2.5 rotate-45 border border-signal bg-signal/20 motion-safe:animate-pulse" />
      {message}
    </div>
  );
}

async function authenticatedApi() {
  const session = await supabase?.auth.getSession();
  const token = session?.data.session?.access_token;
  if (!token) throw new Error("Your session expired. Sign in again.");
  return operationsApi(token);
}

async function loadOperations(api: ReturnType<typeof operationsApi>) {
  const [fleet, flights, disruptions] = await Promise.all([api.fleet(), api.flights(), api.disruptions()]);
  return { fleet, flights, disruptions };
}

export function OperationsProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    if (session === null) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [pathname, router, session]);

  async function signOut() {
    setError("");
    try {
      const result = await supabase?.auth.signOut({ scope: "local" });
      if (result?.error) setError(result.error.message);
    } catch (error) {
      setError(errorMessage(error));
    }
  }

  if (!supabase) return <main className="site-width py-6"><p role="alert" className="text-critical">SkyOps sign-in is unavailable. Check the Supabase configuration.</p></main>;
  if (!session) return <main className="site-width"><LoadingOperations message={session === null ? "Opening sign-in…" : "Checking session…"} /></main>;

  return (
    <>
      <a href="#operations-content" className="sr-only z-20 rounded bg-signal px-4 py-2 font-semibold text-console focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <div className="min-h-screen md:grid md:grid-cols-[13rem_minmax(0,1fr)]">
        <Sidebar />
        <main id="operations-content" className="mx-auto min-w-0 w-full max-w-[96rem] px-4 pb-10 sm:px-6 lg:px-8">
          <div className="mb-3 flex min-h-15 flex-wrap items-center justify-between gap-2 border-b border-line py-2 text-sm sm:gap-3">
            <span className="console-label hidden sm:inline">Operations console</span>
            {error && <span role="alert" className="text-rose-300">{error}</span>}
            <div className="ml-auto flex min-w-0 items-center gap-3">
              <span className="min-w-0 truncate text-xs text-muted" title={session.user.email}>{session.user.email}</span>
              <button type="button" onClick={signOut} className="ops-button shrink-0">Sign out</button>
            </div>
          </div>
          <OperationsSession key={session.user.id}>{children}</OperationsSession>
        </main>
      </div>
    </>
  );
}

function OperationsSession({ children }: { children: ReactNode }) {
  const [data, setData] = useState<OperationsData | null>(null);
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    authenticatedApi().then(loadOperations).then(
      (snapshot) => { if (active) setData(snapshot); },
      (error: unknown) => { if (active) setFailure(errorMessage(error)); },
    );
    return () => { active = false; };
  }, [attempt]);

  async function mutate(action: (api: ReturnType<typeof operationsApi>) => Promise<unknown>) {
    if (busy.current) return "Another change is being saved.";
    busy.current = true;
    try {
      const api = await authenticatedApi();
      await action(api);
      try {
        setData(await loadOperations(api));
      } catch (error) {
        setData(null);
        setFailure(errorMessage(error));
      }
    } catch (error) {
      return errorMessage(error);
    } finally {
      busy.current = false;
    }
  }

  if (failure) return (
    <div className="ops-panel mt-5 p-5">
      <p role="alert" className="text-rose-300">{failure}</p>
      <button type="button" onClick={() => { setFailure(""); setAttempt((value) => value + 1); }} className="ops-button mt-3">Retry</button>
    </div>
  );
  if (!data) return <LoadingOperations message="Loading operations…" />;

  const projectedFlights = data.flights.map((flight): Flight => ({
    ...flight,
    departureUtc: flight.adjustedDepartureUtc,
    arrivalUtc: flight.adjustedArrivalUtc,
    status: (flight.status === "Scheduled" || flight.status === "On time") &&
      Date.parse(flight.adjustedDepartureUtc) > Date.parse(flight.departureUtc) ? "Delayed" : flight.status,
  }));

  return (
    <OperationsContext.Provider value={{
      ...data,
      projectedFlights,
      saveFlight: (fields, id) => mutate((api) => api.saveFlight(fields, id)),
      deleteFlight: (id) => mutate((api) => api.deleteFlight(id)),
      adjustFlight: (id, times) => mutate((api) => api.adjustFlight(id, times)),
      saveAircraft: (fields, id) => mutate((api) => api.saveAircraft(fields, id)),
      deleteAircraft: (id) => mutate((api) => api.deleteAircraft(id)),
      saveDisruption: (fields, id) => mutate((api) => api.saveDisruption(fields, id)),
      resolveDisruption: async (id) => {
        const report = data.disruptions.find((item) => item.id === id);
        if (!report) return "Disruption no longer exists.";
        const { flightId, cause, delayMinutes } = report;
        return mutate((api) => api.saveDisruption({ flightId, cause, delayMinutes, status: "Resolved" }, id));
      },
      conflicts: async (id) => (await authenticatedApi()).conflicts(id),
      impact: async (id) => (await authenticatedApi()).impact(id),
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
