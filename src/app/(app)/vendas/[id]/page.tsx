import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { SaleView } from "@/modules/sales/ui/sale-view";

export const metadata: Metadata = { title: "Venda" };

export default async function Page({ params }: PageProps<"/vendas/[id]">) {
  await requireBusinessContext();
  const { id } = await params;
  return <SaleView id={Number(id)} />;
}
