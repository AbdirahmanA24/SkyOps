import type { Metadata } from "next";
import { AircraftManagement } from "@/components/aircraft-management";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Aircraft | SkyOps" };

export default function AircraftPage() {
  return (
    <>
      <PageHeader title="Aircraft" />
      <AircraftManagement />
    </>
  );
}
