import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { DeckEditView } from "@/modules/decks/ui/edit-view";

export const metadata: Metadata = { title: "Novo deck" };

export default async function Page() {
  await requireBusinessContext();
  return <DeckEditView />;
}
