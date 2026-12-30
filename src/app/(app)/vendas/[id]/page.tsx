import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { findSale } from "@/modules/sales/server/sales";
import { SaleNotFound, SaleView } from "@/modules/sales/ui/sale-view";

export const metadata: Metadata = { title: "Venda" };

export default async function Page({ params }: PageProps<"/vendas/[id]">) {
  const business = await requireBusinessContext();
  const sale = await findSale(business, (await params).id);
  return sale ? <SaleView key={sale.id} sale={sale} /> : <SaleNotFound />;
}
