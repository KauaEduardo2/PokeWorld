import type { Metadata } from "next";
import { DeckBuilderView } from "@/modules/deck-builder/ui/deck-builder-view";
import { requireBusinessContext } from "@/modules/identity/server/context";

export const metadata: Metadata = { title: "Deck Builder" };

export default async function Page() {
  const { businessId } = await requireBusinessContext();
  return <DeckBuilderView businessId={businessId} />;
}
