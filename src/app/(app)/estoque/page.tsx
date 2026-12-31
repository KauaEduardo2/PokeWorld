import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { listStock } from "@/modules/stock/server/stock";
import { StockView } from "@/modules/stock/ui/stock-view";

export const metadata: Metadata = { title: "Estoque" };

export default async function Page() {
  const business = await requireBusinessContext();
  const loadedAt = new Date().getTime();
  return <StockView data={{ items: await listStock(business), loadedAt }} />;
}
