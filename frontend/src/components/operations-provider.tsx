"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Aircraft } from "@/lib/aircraft";
import { operationsApi, type OperationsApi, type OperationsData, type RotationConflicts, type ScheduleTimes } from "@/lib/api";
import { createDemoApi } from "@/lib/demo-api";
import type { DisruptionFields } from "@/lib/disruptions";
import type { Flight, FlightFields } from "@/lib/flights";
import { Sidebar } from "@/components/sidebar";
import { supabase, useSession } from "@/lib/supabase-session";

type Mutation = Promise<string | undefined>;

interface OperationsState extends OperationsData {
  basePath: "/ops" | "/demo";
  projectedFlights: Flight[];
  inventory?: {
    saveFlight: (fields: FlightFields, id?: string) => Mutation;
    deleteFlight: (id: string) => Mutation;
    saveAircraft: (fields: Aircraft, id?: string) => Mutation;
    deleteAircraft: (id: string) => Mutation;
  };
  adjustFlight: (id: string, times?: ScheduleTimes) => Mutation;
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
    <OperationsSession key={session.user.id} getApi={authenticatedApi} manageInventory account={
      <>
        {error && <span role="alert" className="text-rose-300">{error}</span>}
        <span className="min-w-0 text-xs text-muted wrap-anywhere">{session.user.email}</span>
        <button type="button" onClick={signOut} className="ops-button shrink-0">Sign out</button>
      </>
    }>
      {children}
    </OperationsSession>
  );
}

export function DemoOperationsProvider({ children }: { children: ReactNode }) {
  const [demoApi] = useState(createDemoApi);
  const [getApi] = useState(() => async () => demoApi);
  return <OperationsSession getApi={getApi} demo={demoApi}>{children}</OperationsSession>;
}

interface OperationsSessionProps {
  children: ReactNode;
  getApi: () => Promise<OperationsApi>;
  manageInventory?: boolean;
  account?: ReactNode;
  demo?: { reset: () => Promise<void>; exit: () => void };
}

function OperationsSession({ children, getApi, manageInventory, account, demo }: OperationsSessionProps) {
  const [data, setData] = useState<OperationsData | null>(null);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [resetError, setResetError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [revision, setRevision] = useState(0);
  const [resetting, setResetting] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    getApi().then((api) => api.snapshot()).then(
      (snapshot) => { if (active) setData(snapshot); },
      (error: unknown) => { if (active) setFailure(errorMessage(error)); },
    );
    return () => { active = false; };
  }, [attempt, getApi]);

  async function mutate(action: (api: OperationsApi) => Promise<unknown>) {
    if (busy.current) return "Another change is being saved.";
    busy.current = true;
    try {
      const api = await getApi();
      await action(api);
      try {
        setData(await api.snapshot());
        setFailure("");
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

  async function resetSimulation() {
    if (!demo || !window.confirm("Reset the simulation and discard your demo changes?")) return;
    setNotice("");
    setResetError("");
    setResetting(true);
    try {
      const error = await mutate(demo.reset);
      if (error) {
        setResetError(error);
      } else {
        setRevision((value) => value + 1);
        setNotice("Simulation reset.");
      }
    } finally {
      setResetting(false);
    }
  }

  function inventoryAction(action: (inventory: NonNullable<OperationsApi["inventory"]>) => Promise<unknown>) {
    return mutate((api) => {
      if (!api.inventory) throw new Error("Inventory editing requires an operator session.");
      return action(api.inventory);
    });
  }

  const projectedFlights = data?.flights.map((flight): Flight => ({
    ...flight,
    departureUtc: flight.adjustedDepartureUtc,
    arrivalUtc: flight.adjustedArrivalUtc,
    status: (flight.status === "Scheduled" || flight.status === "On time") &&
      Date.parse(flight.adjustedDepartureUtc) > Date.parse(flight.departureUtc) ? "Delayed" : flight.status,
  }));

  return (
    <>
      <a href="#operations-content" className="sr-only z-20 rounded bg-signal px-4 py-2 font-semibold text-console focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <div className="min-h-dvh lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
        <Sidebar demo={Boolean(demo)} />
        <main id="operations-content" className="ops-content mx-auto min-w-0 w-full max-w-[96rem] px-4 pb-10 sm:px-6 xl:px-8">
          <div className="mb-3 flex min-h-15 flex-wrap items-center justify-between gap-2 border-b border-line py-2 text-sm sm:gap-3">
            <span className="console-label hidden sm:inline">Operations console</span>
            <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2 sm:gap-3">
              {demo ? (
                <>
                  <span className="rounded border border-steel/30 bg-steel/10 px-2 py-1 font-mono text-xs text-signal">Demo Mode</span>
                  <button type="button" onClick={resetSimulation} disabled={resetting || (!data && !failure)} className="ops-button">
                    {resetting ? "Resetting…" : "Reset Simulation"}
                  </button>
                  <Link href="/" onClick={demo.exit} className="ops-button">Exit demo</Link>
                </>
              ) : account}
            </div>
          </div>
          {notice && <p role="status" className="mb-3 text-sm text-signal">{notice}</p>}
          {resetError && <p role="alert" className="mb-3 text-sm text-critical">{resetError}</p>}
          {failure ? (
            <div className="ops-panel mt-5 p-5">
              <p role="alert" className="text-rose-300">{failure}</p>
              <button type="button" onClick={() => { setFailure(""); setAttempt((value) => value + 1); }} className="ops-button mt-3">Retry</button>
            </div>
          ) : !data || !projectedFlights ? (
            <LoadingOperations message={demo ? "Loading the simulation…" : "Loading operations…"} />
          ) : (
            <OperationsContext.Provider key={revision} value={{
              ...data,
              basePath: demo ? "/demo" : "/ops",
              projectedFlights,
              inventory: manageInventory ? {
                saveFlight: (fields, id) => inventoryAction((api) => api.saveFlight(fields, id)),
                deleteFlight: (id) => inventoryAction((api) => api.deleteFlight(id)),
                saveAircraft: (fields, id) => inventoryAction((api) => api.saveAircraft(fields, id)),
                deleteAircraft: (id) => inventoryAction((api) => api.deleteAircraft(id)),
              } : undefined,
              adjustFlight: (id, times) => mutate((api) => api.adjustFlight(id, times)),
              saveDisruption: (fields, id) => mutate((api) => api.saveDisruption(fields, id)),
              resolveDisruption: async (id) => {
                const report = data.disruptions.find((item) => item.id === id);
                if (!report) return "Disruption no longer exists.";
                const { flightId, cause, delayMinutes } = report;
                return mutate((api) => api.saveDisruption({ flightId, cause, delayMinutes, status: "Resolved" }, id));
              },
              conflicts: async (id) => (await getApi()).conflicts(id),
              impact: async (id) => (await getApi()).impact(id),
            }}>
              {children}
            </OperationsContext.Provider>
          )}
        </main>
      </div>
    </>
  );
}

export function useOperations() {
  const operations = useContext(OperationsContext);
  if (!operations) throw new Error("OperationsProvider is required.");
  return operations;
}
