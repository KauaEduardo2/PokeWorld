import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { ShoppingView } from "@/modules/purchases/ui/shopping-view";
import { listStock } from "@/modules/stock/server/stock";

export const metadata: Metadata = { title: "Lista de compras" };

export default async function Page() {
  const business = await requireBusinessContext();
  const loadedAt = new Date().getTime();
  return <ShoppingView data={{ items: await listStock(business), loadedAt }} />;
}
