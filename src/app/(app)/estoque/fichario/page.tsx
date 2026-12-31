import type { Metadata } from "next";
import { loadReleaseDays } from "@/modules/catalog/server/catalog";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { listStock } from "@/modules/stock/server/stock";
import { BinderView } from "@/modules/stock/ui/binder/binder-view";

export const metadata: Metadata = { title: "Fichário" };

export default async function Page() {
  const business = await requireBusinessContext();
  const loadedAt = new Date().getTime();
  const [items, releases] = await Promise.all([listStock(business), loadReleaseDays()]);
  return <BinderView data={{ items, loadedAt }} releases={releases} />;
}
