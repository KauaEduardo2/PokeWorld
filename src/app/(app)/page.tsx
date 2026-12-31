import type { Metadata } from "next";
import { listAwards } from "@/modules/badges/server/badges";
import { BadgeSummary } from "@/modules/badges/ui/badge-summary";
import { DashboardView } from "@/modules/dashboard/ui/dashboard-view";
import { requireBusinessContext } from "@/modules/identity/server/context";

export const metadata: Metadata = { title: "Painel" };

export default async function DashboardPage() {
  const awards = await listAwards(await requireBusinessContext());
  return <DashboardView badges={<BadgeSummary awards={awards} />} />;
}
