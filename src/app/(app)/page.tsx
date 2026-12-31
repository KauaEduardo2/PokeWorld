import type { Metadata } from "next";
import { listAwards } from "@/modules/badges/server/badges";
import { BadgeSummary } from "@/modules/badges/ui/badge-summary";
import { DashboardView } from "@/modules/dashboard/ui/dashboard-view";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { readMascot } from "@/modules/mascot/server/mascot";
import { DashboardPartner } from "@/modules/mascot/ui/partner";

export const metadata: Metadata = { title: "Painel" };

export default async function DashboardPage() {
  const business = await requireBusinessContext();
  const [awards, mascot] = await Promise.all([listAwards(business), readMascot(business)]);
  return <DashboardView partner={<DashboardPartner mascot={mascot} />} badges={<BadgeSummary awards={awards} />} />;
}
