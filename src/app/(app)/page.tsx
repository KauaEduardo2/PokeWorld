import type { Metadata } from "next";
import { DashboardView } from "@/modules/dashboard/ui/dashboard-view";
import { requireBusinessContext } from "@/modules/identity/server/context";

export const metadata: Metadata = { title: "Painel" };

export default async function DashboardPage() {
  await requireBusinessContext();
  return <DashboardView />;
}
