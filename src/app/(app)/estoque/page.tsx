import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { listPicks } from "@/modules/sales/server/picking";
import { listStock } from "@/modules/stock/server/stock";
import { StockView } from "@/modules/stock/ui/stock-view";

export const metadata: Metadata = { title: "Estoque" };

export default async function Page() {
  const business = await requireBusinessContext();
  const loadedAt = new Date().getTime();
  const [items, picks] = await Promise.all([listStock(business), listPicks(business)]);
  return <StockView data={{ items, loadedAt }} picks={picks} />;
}
