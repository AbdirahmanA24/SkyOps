"use client";

import { ActiveDisruptions, RecentFlights, SummaryMetrics } from "@/components/dashboard-panels";
import { useOperations } from "@/components/operations-provider";
import { countActiveAircraft } from "@/lib/aircraft";
import { summarizeFlights } from "@/lib/flights";

export function OverviewContent() {
  const { basePath, fleet, flights, projectedFlights, disruptions } = useOperations();
  const summary = summarizeFlights(projectedFlights);
  const activeDisruptions = disruptions.filter(({ status }) => status === "Active");

  return (
    <>
      <SummaryMetrics
        metrics={[
          { label: "Total Flights", value: summary.totalFlights },
          { label: "On-Time Flights", value: summary.onTimeFlights, tone: "on-time" },
          { label: "Scheduled Flights", value: summary.scheduledFlights },
          { label: "Delayed Flights", value: summary.delayedFlights, tone: "delayed" },
          { label: "Active Aircraft", value: countActiveAircraft(fleet) },
          { label: "Active Disruptions", value: activeDisruptions.length },
        ]}
      />
      <p className="mt-2 text-xs text-muted">
        Scheduled is the default status. On time is recorded by an operator. A projected late departure or arrival counts as delayed. Active aircraft excludes maintenance.
      </p>
      <div className="ops-overview-panels mt-5 grid items-start gap-4">
        <RecentFlights flights={summary.recentFlights} href={basePath + "/flights"} />
        <ActiveDisruptions disruptions={activeDisruptions} flights={flights} href={basePath + "/disruptions"} />
      </div>
    </>
  );
}
