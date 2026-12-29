import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { ImportView } from "@/modules/decks/ui/import-view";

export const metadata: Metadata = { title: "Importar lista" };

export default async function Page() {
  await requireBusinessContext();
  return <ImportView />;
}
