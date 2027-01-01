import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { listPicks } from "@/modules/sales/server/picking";
import { findSale } from "@/modules/sales/server/read-sales";
import { SaleNotFound } from "@/modules/sales/ui/sale-missing";
import { SaleView } from "@/modules/sales/ui/sale-view";

export const metadata: Metadata = { title: "Venda" };

export default async function Page({ params }: PageProps<"/vendas/[id]">) {
  const business = await requireBusinessContext();
  const loadedAt = new Date().getTime();
  const sale = await findSale(business, (await params).id);
  if (!sale) return <SaleNotFound />;
  const picks = await listPicks(business, sale.id);
  return <SaleView key={sale.id} sale={sale} picks={picks} loadedAt={loadedAt} />;
}
