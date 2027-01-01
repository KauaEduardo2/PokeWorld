import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { findSale } from "@/modules/sales/server/read-sales";
import { SaleForm } from "@/modules/sales/ui/sale-form";
import { SaleNotFound } from "@/modules/sales/ui/sale-missing";

export const metadata: Metadata = { title: "Editar venda" };

export default async function Page({ params }: PageProps<"/vendas/[id]/editar">) {
  const business = await requireBusinessContext();
  const sale = await findSale(business, (await params).id);
  return sale ? <SaleForm key={sale.id} sale={sale} /> : <SaleNotFound />;
}
