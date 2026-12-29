import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { SaleForm } from "@/modules/sales/ui/sale-form";

export const metadata: Metadata = { title: "Editar orçamento" };

export default async function Page({ params }: PageProps<"/vendas/[id]/editar">) {
  await requireBusinessContext();
  const { id } = await params;
  return <SaleForm saleId={Number(id)} />;
}
