import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const metadata: Metadata = { title: "Flights | SkyOps" };

export default function FlightsPage() {
  return <PlaceholderPage title="Flights" description="Flight schedule management will appear here." />;
}
