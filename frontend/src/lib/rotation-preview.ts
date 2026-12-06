import { apiRequest, type ApiFlight } from "@/lib/api";

export interface PreviewLeg extends ApiFlight {
  impact: "direct" | "downstream" | "recovered" | "on-schedule";
  departureDelayMinutes: number;
  scheduledGroundMinutes: number | null;
  bufferMinutes: number | null;
  absorbedMinutes: number;
  projectedReadyUtc: string | null;
}

export interface RotationPreview {
  initialDelayMinutes: number;
  turnaroundMinutes: number;
  downstreamFlightsAffected: number;
  cumulativeDepartureDelayMinutes: number;
  absorbedDelayMinutes: number;
  recoveryFlight: string | null;
  flights: PreviewLeg[];
}

export const maxPreviewDelay = 120;

export function fetchRotationPreview(delay: number, signal: AbortSignal) {
  return apiRequest<RotationPreview>(null, `/demo/preview?delay=${delay}`, "GET", undefined, signal);
}
