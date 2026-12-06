"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { fetchRotationPreview, maxPreviewDelay, type PreviewLeg, type RotationPreview } from "@/lib/rotation-preview";

const minuteMs = 60_000;
const requestSpacing = 1_250;
const debounceMs = 450;
const impactLabels = {
  direct: "Direct disruption",
  downstream: "Downstream delay",
  recovered: "Schedule recovered",
  "on-schedule": "On schedule",
};

const clock = (time: string) => time.slice(11, 16);

export function DelayTimeline() {
  const [delay, setDelay] = useState(60);
  const [enabled, setEnabled] = useState(false);
  const [result, setResult] = useState<RotationPreview | null>(null);
  const [error, setError] = useState("");
  const [queued, setQueued] = useState(false);
  const [retry, setRetry] = useState(0);
  const board = useRef<HTMLDivElement>(null);
  const nextRequestAt = useRef(0);
  const limitedUntil = useRef(0);

  useEffect(() => {
    const element = board.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setEnabled(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const wait = Math.max(debounceMs, nextRequestAt.current - Date.now(), limitedUntil.current - Date.now());
    const timer = window.setTimeout(async () => {
      setQueued(false);
      nextRequestAt.current = Date.now() + requestSpacing;
      try {
        const preview = await fetchRotationPreview(delay, controller.signal);
        if (!controller.signal.aborted) setResult(preview);
      } catch (failure) {
        if (controller.signal.aborted) return;
        if (failure instanceof ApiError && failure.status === 429) {
          limitedUntil.current = Date.now() + 60_000;
          setError("The preview is rate limited. Retry to queue your selection after a one-minute cooldown.");
        } else {
          setError(failure instanceof Error ? failure.message : "The preview is temporarily unavailable.");
        }
      }
    }, wait);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [delay, enabled, retry]);

  return (
    <>
      <Link href={`/demo?delay=${delay}`} className="landing-link mt-4 inline-block">
        Launch Full Simulation <span aria-hidden="true">→</span>
      </Link>
      <div ref={board} className="rotation-board ops-panel mt-7 overflow-hidden text-left">
        <div className="grid items-center gap-5 border-b border-line p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-md border border-steel/35 bg-steel/10 text-xl text-signal">✈︎</span>
            <div>
              <h3 className="text-lg font-semibold">Aircraft rotation</h3>
              <p className="mt-1 text-xs text-muted">Simulated routes · All times UTC</p>
            </div>
          </div>
          <div>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-4">
              <label htmlFor="preview-delay" className="text-sm font-semibold">Initial departure delay</label>
              <output htmlFor="preview-delay" aria-live="off" className="font-mono text-lg font-semibold text-delay">{delay} min</output>
            </div>
            <input id="preview-delay" type="range" min={0} max={maxPreviewDelay} step={1} value={delay}
              className="block h-8 w-full cursor-pointer accent-delay"
              aria-valuetext={`${delay} minutes`}
              onChange={(event) => {
                setQueued(Date.now() < limitedUntil.current);
                setError("");
                setEnabled(true);
                setDelay(event.currentTarget.valueAsNumber);
              }}
            />
            <div aria-hidden="true" className="flex justify-between font-mono text-xs text-muted"><span>0 min</span><span>120 min</span></div>
          </div>
        </div>
        <div className="px-4 sm:px-6">
          {error ? (
            <div className="flex flex-wrap items-center gap-3 py-3">
              <p role="alert" className="text-sm text-critical">{error}</p>
              <button type="button" className="ops-button" onClick={() => {
                setQueued(Date.now() < limitedUntil.current);
                setError("");
                setRetry((value) => value + 1);
              }}>Retry preview</button>
            </div>
          ) : (
            <p role="status" className="py-3 text-xs text-muted">
              {previewStatus(result, delay, enabled, queued)}
            </p>
          )}
          {result && <RotationResult preview={result} />}
        </div>
      </div>
    </>
  );
}

function previewStatus(result: RotationPreview | null, delay: number, enabled: boolean, queued: boolean) {
  if (queued) return "Preview queued for after the cooldown.";
  if (result?.initialDelayMinutes === delay) return `Showing the ${delay}-minute scenario.`;
  if (result) return `Calculating ${delay} min. Showing the previous ${result.initialDelayMinutes}-minute scenario.`;
  return enabled ? "Calculating the aircraft rotation…" : "Move the slider to explore the rotation.";
}

function RotationResult({ preview }: { preview: RotationPreview }) {
  const { flights, turnaroundMinutes } = preview;
  const airports = [flights[0].origin, ...flights.map((flight) => flight.destination)];
  const start = Date.parse(flights[0].departureUtc);
  const span = Date.parse(flights[flights.length - 1].arrivalUtc) - start + maxPreviewDelay * minuteMs;
  const position = (time: string) => (Date.parse(time) - start) / span * 100;
  const metrics = [
    ["Initial delay", `${preview.initialDelayMinutes} min`],
    ["Downstream flights affected", String(preview.downstreamFlightsAffected)],
    ["Cumulative departure delay", `${preview.cumulativeDepartureDelayMinutes} min`],
    ["Absorbed by buffers", `${preview.absorbedDelayMinutes} min`],
    ["Recovery point", preview.recoveryFlight ?? (preview.initialDelayMinutes ? "Beyond rotation" : "On schedule")],
  ];

  return (
    <>
      <ol aria-label="Aircraft route" className="rotation-route mb-5 grid grid-cols-6">
        {airports.map((airport, index) => <li key={index} className="rotation-node text-center font-mono text-xs font-semibold text-signal">{airport}</li>)}
      </ol>
      <dl aria-label="Delay metrics" className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-5">
        {metrics.map(([label, value]) => (
          <div key={label} className="min-w-0 bg-panel p-3 last:col-span-2 sm:last:col-span-1">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-signal sm:text-base">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line pb-3 text-xs text-muted">
        <span>{turnaroundMinutes} min minimum on the ground between flights</span>
        <ul aria-label="Timeline legend" className="flex flex-wrap gap-x-4 gap-y-2">
          <li className="flex items-center gap-1.5"><span className="w-3 border-t border-steel" />Scheduled</li>
          <li className="flex items-center gap-1.5"><span className="w-3 border-t-2 border-line" />Required ground time</li>
          <li className="flex items-center gap-1.5"><span className="w-3 border-t-2 border-dashed border-steel" />Extra buffer</li>
          <li className="flex items-center gap-1.5"><span className="w-3 border-t-2 border-signal" />Projected</li>
          <li className="flex items-center gap-1.5"><span className="w-3 border-t-2 border-delay" />Projected late</li>
        </ul>
      </div>
      <div aria-hidden="true" className="grid gap-x-5 pt-2 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
        <div className="flex justify-between font-mono text-[0.625rem] text-muted md:col-start-2">
          <span>{clock(flights[0].departureUtc)}</span>
          <span>UTC</span>
          <span>{clock(new Date(start + span).toISOString())}</span>
        </div>
      </div>
      <ol aria-label="Flight timeline" className="divide-y divide-line pb-3">
        {flights.map((flight) => (
          <TimelineLeg key={flight.id} flight={flight} position={position} turnaround={turnaroundMinutes} />
        ))}
      </ol>
    </>
  );
}

function TimelineLeg({ flight, position, turnaround }: {
  flight: PreviewLeg;
  position: (time: string) => number;
  turnaround: number;
}) {
  const delayed = flight.departureDelayMinutes > 0;
  const scheduledStart = position(flight.departureUtc);
  const projectedStart = position(flight.adjustedDepartureUtc);
  const minutesBeforeDeparture = (minutes: number) => position(
    new Date(Date.parse(flight.departureUtc) - minutes * minuteMs).toISOString(),
  );
  const groundStart = minutesBeforeDeparture(flight.scheduledGroundMinutes ?? 0);
  const bufferStart = minutesBeforeDeparture(flight.bufferMinutes ?? 0);
  return (
    <li className="py-3">
      <div className="grid gap-x-5 gap-y-2 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:items-center">
        <div className="flex flex-wrap items-baseline gap-x-2 font-mono text-sm">
          <span className="font-semibold">{flight.number}</span>
          <span className="text-muted">{flight.origin} → {flight.destination}</span>
        </div>
        <div aria-hidden="true" className="rotation-track">
          {flight.scheduledGroundMinutes !== null && (
            <>
              <span className="rotation-bar rotation-ground" style={{ left: `${groundStart}%`, width: `${bufferStart - groundStart}%` }} />
              <span className="rotation-bar rotation-buffer" style={{ left: `${bufferStart}%`, width: `${scheduledStart - bufferStart}%` }} />
            </>
          )}
          <span className="rotation-bar rotation-bar-planned" style={{ left: `${scheduledStart}%`, width: `${position(flight.arrivalUtc) - scheduledStart}%` }} />
          <span className={`rotation-bar rotation-bar-projected ${delayed ? "bg-delay" : "bg-signal"}`} style={{ left: `${projectedStart}%`, width: `${position(flight.adjustedArrivalUtc) - projectedStart}%` }} />
        </div>
        <span className={`text-xs font-semibold ${delayed ? "text-delay" : "text-signal"}`}>
          {impactLabels[flight.impact]}{delayed && ` · +${flight.departureDelayMinutes} min`}
        </span>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
          <span>Scheduled <span className="font-mono text-slate-200">{clock(flight.departureUtc)}–{clock(flight.arrivalUtc)}</span></span>
          <span>Projected <span className={`font-mono ${delayed ? "text-delay" : "text-signal"}`}>{clock(flight.adjustedDepartureUtc)}–{clock(flight.adjustedArrivalUtc)}</span></span>
        </div>
      </div>
      <details className="mt-2 text-xs">
        <summary className="w-fit cursor-pointer py-1 font-semibold text-muted hover:text-signal">Why this timing? <span className="sr-only">{flight.number}</span></summary>
        <p className="mt-2 max-w-2xl leading-5 text-muted">
          {flight.scheduledGroundMinutes === null ? (
            delayed ? `The initial disruption moves both departure and arrival ${flight.departureDelayMinutes} minutes later.` : "The first flight has no initial disruption and departs as scheduled."
          ) : (
            <>
              The schedule leaves {flight.scheduledGroundMinutes} min on the ground, including {turnaround} min required before the next departure and {flight.bufferMinutes} min of extra time.
              {flight.projectedReadyUtc && ` The aircraft is projected to be ready at ${clock(flight.projectedReadyUtc)} UTC.`}
              {" "}{flight.absorbedMinutes > 0 && `The buffer absorbs ${flight.absorbedMinutes} min of incoming delay. `}
              {delayed ? `Departure is still ${flight.departureDelayMinutes} min late.` : "The flight can depart on schedule."}
            </>
          )}
        </p>
      </details>
    </li>
  );
}
