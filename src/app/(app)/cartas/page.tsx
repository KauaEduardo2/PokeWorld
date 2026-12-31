import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { CardsView } from "@/modules/catalog/ui/cards-view";

export const metadata: Metadata = { title: "Cartas" };

export default async function Page() {
  await requireBusinessContext();
  return <CardsView />;
}
