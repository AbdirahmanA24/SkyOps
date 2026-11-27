import { ActiveDisruptions, RecentFlights, SummaryMetrics } from "@/components/dashboard-panels";
import { PageHeader } from "@/components/page-header";
import { dashboard } from "@/data/operations";

export default function OverviewPage() {
  return (
    <>
      <PageHeader title="Operations overview" />
      <SummaryMetrics
        metrics={[
          { label: "Total Flights", value: dashboard.totalFlights },
          { label: "On-Time Flights", value: dashboard.onTimeFlights, tone: "on-time" },
          { label: "Delayed Flights", value: dashboard.delayedFlights, tone: "delayed" },
          { label: "Active Aircraft", value: dashboard.activeAircraft },
        ]}
      />
      <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)]">
        <RecentFlights flights={dashboard.recentFlights} />
        <ActiveDisruptions disruptions={dashboard.activeDisruptions} />
      </div>
    </>
  );
}
