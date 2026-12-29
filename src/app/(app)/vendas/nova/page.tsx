import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { SaleForm } from "@/modules/sales/ui/sale-form";

export const metadata: Metadata = { title: "Nova venda" };

export default async function Page({ searchParams }: PageProps<"/vendas/nova">) {
  await requireBusinessContext();
  const { deck } = await searchParams;
  return <SaleForm deckSlug={typeof deck === "string" ? deck : undefined} />;
}
