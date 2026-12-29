"use client";

import { createContext, use, useMemo, useState } from "react";
import type { Card } from "@/modules/catalog/domain/card";
import { summarizeDeck, uniqueSlug, type Deck } from "@/modules/decks/domain/deck";
import { saleFigures, soldCount, type Sale } from "@/modules/sales/domain/sale";
import { exampleCards, exampleDecks, exampleMarks, exampleSales, exampleToday } from "./data";

type DeckInput = Omit<Deck, "slug">;

function useExampleState() {
  const [cards, setCards] = useState<Card[]>(exampleCards);
  const [decks, setDecks] = useState<Deck[]>(exampleDecks);
  const [sales, setSales] = useState<Sale[]>(exampleSales);

  return useMemo(() => {
    const cardIndex = new Map(cards.map((card) => [card.id, card]));
    const findDeck = (slug: string) => decks.find((deck) => deck.slug === slug);

    return {
      cards,
      cardIndex,
      decks,
      sales,
      marks: exampleMarks,
      today: exampleToday,
      findDeck,
      findSale: (id: number) => sales.find((sale) => sale.id === id),
      summaryOf: (deck: Pick<Deck, "cards" | "priceCents" | "pendingLines">) => summarizeDeck(deck, cardIndex, exampleMarks),
      figuresOf: (sale: Sale) => saleFigures(sale, findDeck(sale.deckSlug), cardIndex, exampleMarks),
      soldThisMonth: (slug: string) => soldCount(sales, slug, `${exampleToday.slice(0, 7)}-01`),

      setCardCost(cardId: string, costCents: number | null) {
        setCards((current) => current.map((card) => (card.id === cardId ? { ...card, costCents } : card)));
      },
      /** Cria (sem endereço) ou altera um deck. Devolve o endereço dele. */
      saveDeck(input: DeckInput, slug?: string) {
        const target = slug ?? uniqueSlug(input.name, decks.map((deck) => deck.slug));
        const saved = { ...input, slug: target };
        setDecks((current) => (slug ? current.map((deck) => (deck.slug === slug ? saved : deck)) : [saved, ...current]));
        return target;
      },
      /** Cria (sem número) ou altera uma venda. Devolve o número dela. */
      saveSale(sale: Omit<Sale, "id"> & { id?: number }) {
        const id = sale.id ?? Math.max(0, ...sales.map((other) => other.id)) + 1;
        const saved = { ...sale, id };
        setSales((current) => (sale.id ? current.map((other) => (other.id === id ? saved : other)) : [...current, saved]));
        return id;
      },
    };
  }, [cards, decks, sales]);
}

const ExampleContext = createContext<ReturnType<typeof useExampleState> | null>(null);

/** Guarda as mudanças só na memória da página. Recarregar desfaz tudo. */
export function ExampleProvider({ children }: { children: React.ReactNode }) {
  return <ExampleContext value={useExampleState()}>{children}</ExampleContext>;
}

export function useExample() {
  const store = use(ExampleContext);
  if (!store) throw new Error("useExample precisa estar dentro de ExampleProvider.");
  return store;
}
