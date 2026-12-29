import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { DecksView } from "@/modules/decks/ui/decks-view";

export const metadata: Metadata = { title: "Decks" };

export default async function Page() {
  await requireBusinessContext();
  return <DecksView />;
}
