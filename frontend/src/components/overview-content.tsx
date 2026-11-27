"use client";

import { RecentFlights, SummaryMetrics } from "@/components/dashboard-panels";
import { useOperations } from "@/components/operations-provider";
import { countActiveAircraft } from "@/lib/aircraft";
import { summarizeFlights } from "@/lib/flights";
import type { ReactNode } from "react";

export function OverviewContent({ children }: { children: ReactNode }) {
  const { fleet, flights } = useOperations();
  const summary = summarizeFlights(flights);

  return (
    <>
      <SummaryMetrics
        metrics={[
          { label: "Total Flights", value: summary.totalFlights },
          { label: "On-Time Flights", value: summary.onTimeFlights, tone: "on-time" },
          { label: "Delayed Flights", value: summary.delayedFlights, tone: "delayed" },
          { label: "Active Aircraft", value: countActiveAircraft(fleet) },
        ]}
      />
      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)]">
        <RecentFlights flights={summary.recentFlights} />
        {children}
      </div>
    </>
  );
}
