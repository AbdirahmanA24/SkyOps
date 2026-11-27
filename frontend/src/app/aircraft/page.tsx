import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const metadata: Metadata = { title: "Aircraft | SkyOps" };

export default function AircraftPage() {
  return <PlaceholderPage title="Aircraft" description="Fleet management will appear here." />;
}
