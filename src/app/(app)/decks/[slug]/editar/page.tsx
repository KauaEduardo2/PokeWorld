import type { Metadata } from "next";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { DeckEditView } from "@/modules/decks/ui/edit-view";

export const metadata: Metadata = { title: "Editar deck" };

export default async function Page({ params }: PageProps<"/decks/[slug]/editar">) {
  await requireBusinessContext();
  const { slug } = await params;
  return <DeckEditView slug={slug} />;
}
