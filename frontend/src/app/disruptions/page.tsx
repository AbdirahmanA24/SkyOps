import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";

export const metadata: Metadata = { title: "Disruptions | SkyOps" };

export default function DisruptionsPage() {
  return <PlaceholderPage title="Disruptions" description="Disruption monitoring and recovery will appear here." />;
}
