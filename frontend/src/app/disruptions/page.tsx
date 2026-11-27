import type { Metadata } from "next";
import { DisruptionManagement } from "@/components/disruption-management";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Disruptions | SkyOps" };

export default function DisruptionsPage() {
  return (
    <>
      <PageHeader title="Disruptions" />
      <DisruptionManagement />
    </>
  );
}
