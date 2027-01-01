import { useEffect, useState } from "react";
import type { Card } from "@/modules/catalog/domain/card";
import { findCover } from "@/modules/decks/domain/cover";
import { addBlock } from "@/modules/decks/domain/deck-rules";
import { teamOf } from "@/modules/decks/domain/team";
import { useWorkspace } from "@/modules/workspace/store";
import type { Draft } from "../domain/builder";
import type { PendingLine } from "./deck-panel";
import { keepDraft, readDraft } from "./draft-storage";

/** O deck em montagem, guardado no navegador, e tudo o que se calcula dele. */
export function useDeckDraft(businessId: string) {
  const { cardIndex, coverIndex, summaryOf } = useWorkspace();
  const [draft, setDraft] = useState<Draft>(() => readDraft(businessId));
  useEffect(() => keepDraft(businessId, draft), [businessId, draft]);

  // O catálogo pode ser recarregado com a página aberta e já não ter uma carta do deck.
  const known = draft.cards.filter(({ cardId }) => cardIndex.has(cardId));
  const missing = draft.cards.filter(({ cardId }) => !cardIndex.has(cardId));
  const pending: PendingLine[] = [
    ...draft.pendingLines.map((text, position) => ({
      text,
      seekable: true,
      drop: () => setDraft({ ...draft, pendingLines: draft.pendingLines.toSpliced(position, 1) }),
    })),
    ...missing.map(({ cardId, quantity }) => ({
      text: `${quantity} de uma carta que saiu do catálogo (${cardId})`,
      seekable: false,
      drop: () => setDraft({ ...draft, cards: draft.cards.filter((card) => card.cardId !== cardId) }),
    })),
  ];
  const pendingLines = pending.map(({ text }) => text);
  const summary = summaryOf({ cards: known, pendingLines });
  const lines = known.map(({ cardId, quantity }) => ({ card: cardIndex.get(cardId)!, quantity }));
  const quantities = new Map(known.map(({ cardId, quantity }) => [cardId, quantity]));
  const quantityOf = (card: Card) => quantities.get(card.id) ?? 0;
  const blockOf = (card: Card) => addBlock(summary, card, quantityOf(card));
  const cover = findCover("", known, coverIndex);
  const team = teamOf(lines.toSorted((a, b) => b.quantity - a.quantity));

  return { draft, setDraft, pending, pendingLines, summary, lines, quantityOf, blockOf, cover, team };
}
