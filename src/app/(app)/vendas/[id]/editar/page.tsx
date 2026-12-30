import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { saleKeySchema } from "@/modules/sales/domain/sale-input";
import { getSale } from "@/modules/sales/server/sales";
import { SaleForm } from "@/modules/sales/ui/sale-form";
import { SaleNotFound } from "@/modules/sales/ui/sale-view";

export const metadata: Metadata = { title: "Editar venda" };

export default async function Page({ params }: PageProps<"/vendas/[id]/editar">) {
  const business = await requireBusinessContext();
  const { id } = await params;
  const key = saleKeySchema.shape.id.safeParse(Number(id));
  const sale = key.success ? await getSale(business, key.data) : null;
  return sale ? <SaleForm key={sale.id} sale={sale} /> : <SaleNotFound />;
}
