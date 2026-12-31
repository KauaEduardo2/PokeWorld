import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { SalesView } from "@/modules/sales/ui/sales-view";

export const metadata: Metadata = { title: "Vendas" };

export default async function Page() {
  await requireBusinessContext();
  return <SalesView />;
}
