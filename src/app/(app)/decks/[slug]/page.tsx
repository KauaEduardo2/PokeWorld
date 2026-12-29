import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { DeckView } from "@/modules/decks/ui/deck-view";
import { DeckHistory } from "@/modules/sales/ui/deck-history";

export const metadata: Metadata = { title: "Deck" };

export default async function Page({ params }: PageProps<"/decks/[slug]">) {
  await requireBusinessContext();
  const { slug } = await params;
  return <DeckView slug={slug} history={<DeckHistory slug={slug} />} />;
}
