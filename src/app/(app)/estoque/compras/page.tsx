import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { ShoppingView } from "@/modules/purchases/ui/shopping-view";
import { listPicks } from "@/modules/sales/server/picking";
import { listStock } from "@/modules/stock/server/stock";

export const metadata: Metadata = { title: "Lista de compras" };

export default async function Page() {
  const business = await requireBusinessContext();
  const loadedAt = new Date().getTime();
  const [items, picks] = await Promise.all([listStock(business), listPicks(business)]);
  return <ShoppingView data={{ items, loadedAt }} picks={picks} />;
}
