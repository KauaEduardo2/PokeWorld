"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CardList } from "@/modules/catalog/ui/card-list";
import { isInRotation } from "@/modules/catalog/domain/card";
import { useExample } from "@/modules/example/store";
import { formatCents } from "@/shared/money";
import { BackLink, EmptyState, Figures, pageClass } from "@/shared/ui/page";
import { Scene } from "@/shared/ui/scene";
import { toneStyle } from "@/shared/ui/tone";
import { DECK_SIZE, resolveCards } from "../domain/deck";
import { DeckArt } from "./deck-art";
import { DeckIssues } from "./deck-issues";

/** `history` vem da página: Decks não depende de Vendas. */
export function DeckView({ slug, history }: { slug: string; history: React.ReactNode }) {
  const router = useRouter();
  const [copying, setCopying] = useState(false);
  const { findDeck, cardIndex, marks, summaryOf, soldThisMonth, saveDeck } = useExample();
  const deck = findDeck(slug);
  if (!deck) return <DeckNotFound />;

  const summary = summaryOf(deck);
  const lines = resolveCards(deck.cards, cardIndex).map(({ card, quantity }) => ({ card, quantity, unitCostCents: card.costCents }));

  function duplicate() {
    if (!deck) return;
    setCopying(true); // um segundo clique criaria outra cópia
    router.push(`/decks/${saveDeck({ ...deck, name: `${deck.name} (cópia)` })}/editar`);
  }

  return (
    <div style={toneStyle(deck.tone)} className={pageClass}>
      <BackLink href="/decks">Todos os decks</BackLink>
      <Scene className="flex min-h-96 items-end p-6 md:min-h-72 md:p-8">
        <DeckArt deck={deck} cards={cardIndex} />
        <div className="relative z-10">
          <h1 className="max-w-md text-4xl font-semibold tracking-tight md:text-5xl">{deck.name}</h1>
          <p className="mt-2 text-tone">
            {summary.size} de {DECK_SIZE} cartas
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/vendas/nova?deck=${deck.slug}`} className="btn-primary">
              Vender
            </Link>
            <Link href={`/decks/${deck.slug}/editar`} className="btn-secondary">
              Editar
            </Link>
            <button type="button" onClick={duplicate} disabled={copying} className="btn-secondary">
              Duplicar
            </button>
          </div>
        </div>
      </Scene>
      <div className="space-y-10 px-0 py-8 md:px-4">
        <Figures
          items={[
            ["Preço", formatCents(deck.priceCents)],
            summary.costCents === null
              ? ["Custo incompleto", formatCents(summary.partialCostCents), "sem contar o que falta"]
              : ["Custo", formatCents(summary.costCents)],
            summary.marginCents === null
              ? ["Margem", "Indefinida"]
              : ["Margem", formatCents(summary.marginCents), deck.priceCents > 0 ? `${Math.round((summary.marginCents / deck.priceCents) * 100)}% do preço` : undefined],
            ["Vendidos no mês", String(soldThisMonth(slug))],
          ]}
        />
        <DeckIssues deck={deck} summary={summary} editHref={`/decks/${deck.slug}/editar`} />
        <section>
          <h2 className="mb-5 text-xl font-semibold">Cartas</h2>
          <CardList lines={lines} isFlagged={(card) => !isInRotation(card, marks)} />
        </section>
        {deck.originalList && (
          <details>
            <summary className="min-h-11 cursor-pointer font-semibold">Lista original importada</summary>
            <pre className="mt-2 rounded-2xl bg-sky/50 p-5 font-sans whitespace-pre-wrap">{deck.originalList}</pre>
          </details>
        )}
        <section>
          <h2 className="mb-4 text-xl font-semibold">Histórico de vendas</h2>
          {history}
        </section>
      </div>
    </div>
  );
}

export function DeckNotFound() {
  return (
    <div className={pageClass}>
      <EmptyState title="Este deck não existe">
        <p>Mudanças de exemplo somem quando a página é recarregada.</p>
        <Link href="/decks" className="btn-secondary">
          Ver todos os decks
        </Link>
      </EmptyState>
    </div>
  );
}
