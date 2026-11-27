import { ActiveDisruptions } from "@/components/dashboard-panels";
import { OverviewContent } from "@/components/overview-content";
import { PageHeader } from "@/components/page-header";
import { dashboard } from "@/data/operations";

export default function OverviewPage() {
  return (
    <>
      <PageHeader title="Operations overview" />
      <OverviewContent>
        <ActiveDisruptions disruptions={dashboard.activeDisruptions} />
      </OverviewContent>
    </>
  );
}
