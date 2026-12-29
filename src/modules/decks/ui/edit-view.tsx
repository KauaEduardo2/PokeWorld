"use client";

import { useExample } from "@/modules/example/store";
import { BackLink, PageHeader, pageClass } from "@/shared/ui/page";
import { DeckEditor } from "./deck-editor";
import { DeckNotFound } from "./deck-view";

const blank = { cards: [], pendingLines: [], originalList: null };

/** Sem `slug`, cria um deck novo. */
export function DeckEditView({ slug }: { slug?: string }) {
  const { findDeck } = useExample();
  const deck = slug === undefined ? undefined : findDeck(slug);
  if (slug !== undefined && !deck) return <DeckNotFound />;

  return (
    <section className={pageClass}>
      <BackLink href={deck ? `/decks/${deck.slug}` : "/decks"}>{deck ? deck.name : "Todos os decks"}</BackLink>
      <PageHeader title={deck ? "Editar deck" : "Novo deck"} />
      <DeckEditor draft={deck ?? blank} />
    </section>
  );
}
