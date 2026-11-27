import type { FlightStatus } from "@/lib/flights";
import { StatusBadge } from "@/components/status-badge";

const statusColors: Record<FlightStatus, string> = {
  Scheduled: "bg-blue-400/10 text-blue-300",
  "On time": "bg-emerald-400/10 text-emerald-300",
  Delayed: "bg-amber-400/10 text-amber-300",
  Cancelled: "bg-rose-400/10 text-rose-300",
  Completed: "bg-slate-400/10 text-slate-300",
};

export function FlightStatusBadge({ status }: { status: FlightStatus }) {
  return <StatusBadge label={status} color={statusColors[status]} />;
}
