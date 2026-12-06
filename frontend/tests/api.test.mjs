import assert from "node:assert/strict";
import process from "node:process";
import test from "node:test";
import { ApiError, apiRequest, operationsApi } from "../src/lib/api.ts";

function configure(t, url) {
  const previous = process.env.NEXT_PUBLIC_API_URL;
  if (url) process.env.NEXT_PUBLIC_API_URL = url;
  else delete process.env.NEXT_PUBLIC_API_URL;
  t.after(() => {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = previous;
  });
}

test("requires an explicit API origin and rejects remote cleartext without sending a token", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail("Unexpected fetch"));
  configure(t, undefined);
  await assert.rejects(apiRequest("test-token", "/flights"), /API URL is missing/);
  process.env.NEXT_PUBLIC_API_URL = "http://api.example.test";
  await assert.rejects(apiRequest("test-token", "/flights"), /HTTPS origin/);
  assert.equal(fetch.mock.callCount(), 0);
});

test("uses the configured HTTPS origin and preserves backend errors", async (t) => {
  configure(t, "https://skyops-api.example.test/");
  t.mock.method(globalThis, "fetch", (url, options) => {
    assert.equal(url, "https://skyops-api.example.test/flights");
    assert.equal(options.headers.Authorization, "Bearer test-token");
    assert.equal(options.redirect, "error");
    return Promise.resolve(Response.json({ detail: "Operator access required." }, { status: 403 }));
  });
  await assert.rejects(apiRequest("test-token", "/flights"), /Operator access required/);
});

test("local requests work and failed mutations are never retried", async (t) => {
  configure(t, "http://127.0.0.1:8000");
  const fetch = t.mock.method(globalThis, "fetch", async () => { throw new TypeError("Network unavailable"); });
  await assert.rejects(apiRequest("test-token", "/flights", "POST", {}), /check whether the change was saved/);
  assert.equal(fetch.mock.callCount(), 1);
});

test("timeouts report an unavailable API and preserve safe retry guidance", async (t) => {
  configure(t, "https://skyops-api.example.test");
  t.mock.method(AbortSignal, "timeout", () => AbortSignal.abort());
  t.mock.method(globalThis, "fetch", async (_url, options) => { options.signal.throwIfAborted(); });
  await assert.rejects(apiRequest("test-token", "/flights"), /timed out.*Try again shortly/);
});

test("guest start sends no credentials and expired demo requests preserve their status", async (t) => {
  configure(t, "https://skyops-api.example.test");
  const fetch = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://skyops-api.example.test/demo/session");
    assert.equal(options.cache, "no-store");
    if (options.method === "POST") {
      assert.equal(options.headers.Authorization, undefined);
      return Response.json({ token: "guest-fixture" }, { status: 201 });
    }
    assert.equal(options.headers.Authorization, "Bearer guest-fixture");
    return Response.json({ detail: "Demo session is invalid or expired." }, { status: 401 });
  });
  assert.deepEqual(await apiRequest(null, "/demo/session", "POST"), { token: "guest-fixture" });
  await assert.rejects(apiRequest("guest-fixture", "/demo/session"), (error) => error instanceof ApiError && error.status === 401);
  assert.equal(fetch.mock.callCount(), 2);
});

test("operator snapshots and inventory mutations retain their protected API routes", async (t) => {
  configure(t, "https://skyops-api.example.test");
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer operator-fixture");
    requests.push([new URL(url).pathname, options.method]);
    return options.method === "DELETE" ? new Response(null, { status: 204 }) : Response.json([]);
  });
  const operator = operationsApi("operator-fixture");
  assert.deepEqual(await operator.snapshot(), { fleet: [], flights: [], disruptions: [] });
  await operator.inventory.deleteFlight("example-flight");
  assert.deepEqual(requests, [
    ["/aircraft", "GET"], ["/flights", "GET"], ["/disruptions", "GET"], ["/flights/example-flight", "DELETE"],
  ]);
});

test("cancelling a preview request suppresses a stale result without affecting other requests", async (t) => {
  configure(t, "https://skyops-api.example.test");
  const controller = new AbortController();
  const fetchMock = t.mock.method(globalThis, "fetch", async (_url, options) => {
    if (options.signal.aborted) options.signal.throwIfAborted();
    return Response.json({ initialDelayMinutes: 60 });
  });
  controller.abort();
  await assert.rejects(apiRequest(null, "/demo/preview?delay=120", "GET", undefined, controller.signal), { name: "AbortError" });
  assert.deepEqual(await apiRequest(null, "/demo/preview?delay=60"), { initialDelayMinutes: 60 });
  assert.equal(fetchMock.mock.callCount(), 2);
});

test("projected metrics distinguish scheduled, recorded on-time and arrival-only delays", async () => {
  const { projectFlight, summarizeFlights, selectFlights } = await import("../src/lib/flights.ts");
  const original = {
    id: "f", number: "SK 152", origin: "MSP", destination: "ORD", aircraftId: "PREVIEW-1",
    departureUtc: "2026-01-01T08:00:00Z", arrivalUtc: "2026-01-01T09:25:00Z",
    adjustedDepartureUtc: "2026-01-01T08:00:00Z", adjustedArrivalUtc: "2026-01-01T09:25:00Z",
    manualDepartureUtc: null, manualArrivalUtc: null, status: "Scheduled",
  };
  const arrivalOnly = { ...original, adjustedArrivalUtc: "2026-01-01T09:35:00Z" };
  const snapshots = [
    original, { ...original, status: "On time" }, arrivalOnly,
    { ...arrivalOnly, status: "Cancelled" }, { ...arrivalOnly, status: "Completed" },
    { ...original, status: "Delayed" },
  ].map((flight, index) => projectFlight({ ...flight, id: String(index) }));
  assert.deepEqual(snapshots.map(({ status }) => status), ["Scheduled", "On time", "Delayed", "Cancelled", "Completed", "Delayed"]);
  const { recentFlights, ...summary } = summarizeFlights(snapshots);
  assert.equal(recentFlights.length, 6);
  assert.deepEqual(summary, { totalFlights: 6, onTimeFlights: 1, scheduledFlights: 1, delayedFlights: 2 });
  assert.equal(selectFlights(snapshots, "", "Delayed", "earliest").length, 2);
  assert.equal(projectFlight(original).status, "Scheduled");
  assert.equal(projectFlight({ ...original, status: "On time" }).status, "On time");
});
