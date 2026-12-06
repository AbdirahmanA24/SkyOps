import { ApiError, apiRequest, type OperationsApi, type OperationsData, type RotationConflicts } from "@/lib/api";

interface DemoSession extends OperationsData {
  token: string;
  expiresAt: number;
  previewDelay: number | null;
  impacts: Record<string, string[]>;
  conflicts: Record<string, RotationConflicts>;
}

function demoStartPath(delay: string | number | null) {
  return delay === null ? "/demo/session" : `/demo/session?${new URLSearchParams({ delay: String(delay) })}`;
}

const storageKey = "skyops.guest-demo";

function readToken() {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function storeToken(token: string | null) {
  try {
    if (token === null) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, token);
  } catch {
    // Guests can still use the demo when browser storage is unavailable.
  }
}

export function createDemoApi() {
  let session: DemoSession | undefined;
  let opening: Promise<DemoSession> | undefined;
  let closed = false;

  function accept(next: DemoSession) {
    session = next;
    if (!closed) storeToken(next.token);
    return next;
  }

  async function start(delay: string | number | null) {
    const launchUrl = new URL(window.location.href);
    const next = await apiRequest<DemoSession>(null, demoStartPath(delay), "POST");
    if (delay !== null && next.previewDelay !== Number(delay)) {
      throw new Error("The API did not load the selected scenario. Try again after the backend is updated.");
    }
    accept(next);
    if (!closed && window.location.href === launchUrl.href && launchUrl.searchParams.has("delay")) {
      launchUrl.searchParams.delete("delay");
      window.history.replaceState(null, "", launchUrl);
    }
    return next;
  }

  async function open() {
    const launchUrl = new URL(window.location.href);
    const delay = launchUrl.pathname === "/demo" ? launchUrl.searchParams.get("delay") : null;
    if (delay !== null) return start(delay);
    const token = readToken();
    if (token) {
      try {
        return accept(await apiRequest<DemoSession>(token, "/demo/session"));
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
        if (!closed) storeToken(null);
      }
    }
    return start(null);
  }

  async function current() {
    if (session) {
      if (Date.now() >= session.expiresAt * 1_000) throw new Error("This demo session expired. Reset the simulation to continue.");
      return session;
    }
    if (!opening) opening = open().finally(() => { opening = undefined; });
    return opening;
  }

  async function action(body: unknown) {
    const { token } = await current();
    accept(await apiRequest<DemoSession>(token, "/demo/actions", "POST", body));
  }

  return {
    snapshot: async () => {
      const { fleet, flights, disruptions } = await current();
      return { fleet, flights, disruptions };
    },
    conflicts: async (id) => (await current()).conflicts[id] ?? { planned: [], adjusted: [] },
    impact: async (id) => (await current()).impacts[id] ?? [],
    adjustFlight: (flightId, times) => action({ action: "adjustSchedule", flightId, times: times ?? null }),
    saveDisruption: (fields, disruptionId) => action({ action: "saveDisruption", fields, disruptionId }),
    reset: async () => { await start(session?.previewDelay ?? null); },
    exit: () => { closed = true; storeToken(null); },
  } satisfies OperationsApi & { reset: () => Promise<void>; exit: () => void };
}
