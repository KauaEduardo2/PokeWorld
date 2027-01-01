import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { listPicks } from "@/modules/sales/server/picking";
import { findSale } from "@/modules/sales/server/read-sales";
import { PickingView } from "@/modules/sales/ui/picking-view";
import { SaleNotFound } from "@/modules/sales/ui/sale-missing";
import { listStock } from "@/modules/stock/server/stock";

export const metadata: Metadata = { title: "Montagem" };

export default async function Page({ params }: PageProps<"/vendas/[id]/montagem">) {
  const business = await requireBusinessContext();
  const loadedAt = new Date().getTime();
  const sale = await findSale(business, (await params).id);
  if (!sale) return <SaleNotFound />;
  if (sale.status !== "assembling") redirect(`/vendas/${sale.id}`);
  const [picks, items] = await Promise.all([listPicks(business), listStock(business)]);
  return <PickingView key={sale.id} sale={sale} picks={picks} stock={{ items, loadedAt }} />;
}
