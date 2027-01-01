import type { Metadata } from "next";
import { listAwards, readProgress } from "@/modules/badges/server/badges";
import { BadgesView } from "@/modules/badges/ui/badges-view";
import { requireBusinessContext } from "@/modules/identity/server/context";

export const metadata: Metadata = { title: "Insígnias" };

export default async function Page() {
  const business = await requireBusinessContext();
  const [awards, progress] = await Promise.all([listAwards(business), readProgress(business)]);
  return <BadgesView awards={awards} progress={progress} />;
}
