"use client";

import { createClient, type Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Aircraft } from "@/lib/aircraft";
import { operationsApi, type ApiFlight, type RotationConflicts, type ScheduleTimes } from "@/lib/api";
import type { Disruption, DisruptionFields } from "@/lib/disruptions";
import type { Flight, FlightFields } from "@/lib/flights";
import { SignIn } from "@/components/sign-in";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const client = url && key ? createClient(url, key) : null;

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

async function authenticatedApi() {
  const session = await client?.auth.getSession();
  const token = session?.data.session?.access_token;
  if (!token) throw new Error("Your session expired. Sign in again.");
  return operationsApi(token);
}

async function loadOperations(api: ReturnType<typeof operationsApi>) {
  const [fleet, flights, disruptions] = await Promise.all([api.fleet(), api.flights(), api.disruptions()]);
  return { fleet, flights, disruptions };
}

export function OperationsProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!client) return;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => subscription.unsubscribe();
  }, []);

  async function signOut() {
    setError("");
    try {
      const result = await client?.auth.signOut({ scope: "local" });
      if (result?.error) setError(result.error.message);
    } catch (error) {
      setError(errorMessage(error));
    }
  }

  if (!client) return <p role="alert" className="py-6 text-rose-300">Configure the Supabase URL and publishable key to continue.</p>;
  if (session === undefined) return <p role="status" className="py-6">Checking session…</p>;
  if (!session) return <SignIn client={client} />;

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-3 pt-4 text-sm">
        {error && <span role="alert" className="text-rose-300">{error}</span>}
        <span className="break-all text-slate-400">{session.user.email}</span>
        <button type="button" onClick={signOut} className="rounded-md border border-slate-700 px-3 py-1.5 hover:bg-slate-800">Sign out</button>
      </div>
      <OperationsSession key={session.user.id}>{children}</OperationsSession>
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
    <div className="py-6">
      <p role="alert" className="text-rose-300">{failure}</p>
      <button type="button" onClick={() => { setFailure(""); setAttempt((value) => value + 1); }} className="mt-3 text-blue-300 hover:underline">Retry</button>
    </div>
  );
  if (!data) return <p role="status" className="py-6">Loading operations…</p>;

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
