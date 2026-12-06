import assert from "node:assert/strict";
import process from "node:process";
import test from "node:test";
import { apiRequest } from "../src/lib/api.ts";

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
