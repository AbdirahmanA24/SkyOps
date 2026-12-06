import type { ReactNode } from "react";
import { OperationsProvider } from "@/components/operations-provider";

export default function OperationsLayout({ children }: { children: ReactNode }) {
  return <OperationsProvider>{children}</OperationsProvider>;
}
