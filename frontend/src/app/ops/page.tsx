import { OverviewContent } from "@/components/overview-content";
import { PageHeader } from "@/components/page-header";

export default function OverviewPage() {
  return (
    <>
      <PageHeader title="Operations overview" overview />
      <OverviewContent />
    </>
  );
}
