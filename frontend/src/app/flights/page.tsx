import type { Metadata } from "next";
import { FlightSchedule } from "@/components/flight-schedule";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Flights | SkyOps" };

export default function FlightsPage() {
  return (
    <>
      <PageHeader title="Flights" />
      <FlightSchedule />
    </>
  );
}
