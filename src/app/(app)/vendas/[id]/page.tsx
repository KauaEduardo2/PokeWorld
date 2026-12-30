import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { saleKeySchema } from "@/modules/sales/domain/sale-input";
import { getSale } from "@/modules/sales/server/sales";
import { SaleNotFound, SaleView } from "@/modules/sales/ui/sale-view";

export const metadata: Metadata = { title: "Venda" };

export default async function Page({ params }: PageProps<"/vendas/[id]">) {
  const business = await requireBusinessContext();
  const { id } = await params;
  const key = saleKeySchema.shape.id.safeParse(Number(id));
  const sale = key.success ? await getSale(business, key.data) : null;
  return sale ? <SaleView key={sale.id} sale={sale} /> : <SaleNotFound />;
}
