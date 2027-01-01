import { isInRotation, type Card, type CardIndex } from "@/modules/catalog/domain/card";

export const DECK_SIZE = 60;
export const COPY_LIMIT = 4;
export const ACE_SPEC_LIMIT = 1;
export const MAX_LIST_LENGTH = 10_000;

export type DeckCard = { cardId: string; quantity: number };
/** A mesma linha, já com a carta do catálogo. */
export type DeckLine = { card: Card; quantity: number };
export const countCopies = (cards: readonly { quantity: number }[]) =>
  cards.reduce((sum, { quantity }) => sum + quantity, 0);

/** Lista de cartas de uma venda. Cada venda tem a sua; não há decks salvos à parte. */
export type DeckList = {
  /** Texto colado, intacto. */
  text: string;
  /** Impressão escolhida pela pessoa para cada linha que gerou dúvida. */
  choices: Readonly<Record<string, string>>;
  cards: DeckCard[];
  /** Linhas do texto que ainda não têm carta definida. */
  pendingLines: string[];
};

export const emptyList: DeckList = { text: "", choices: {}, cards: [], pendingLines: [] };

export function resolveCards(cards: readonly DeckCard[], index: CardIndex): DeckLine[] {
  return cards.map(({ cardId, quantity }) => {
    const card = index.get(cardId);
    if (!card) throw new Error(`Carta ausente do catálogo: ${cardId}`);
    return { card, quantity };
  });
}

/** Uma linha pendente ou a falta de lista deixam o total incompleto; nunca valem zero. */
export function summarizeDeck(
  deck: Pick<DeckList, "cards" | "pendingLines">,
  index: CardIndex,
  marks: readonly string[],
) {
  const lines = resolveCards(deck.cards, index);
  const copies = new Map<string, number>();
  for (const { card, quantity } of lines) {
    if (!card.basicEnergy) copies.set(card.nameEn, (copies.get(card.nameEn) ?? 0) + quantity);
  }
  const complete = lines.length > 0 && deck.pendingLines.length === 0;

  return {
    size: lines.reduce((sum, line) => sum + line.quantity, 0),
    costCents: complete ? lines.reduce((sum, { card, quantity }) => sum + card.costCents * quantity, 0) : null,
    /** Cartas cujo custo ninguém conferiu ainda. */
    standardCost: lines.filter(({ card }) => card.standardCost).map(({ card }) => card),
    /** Cópias de cada carta, pelo nome em inglês. Energia básica não conta. */
    copies,
    aceSpecs: lines.reduce((sum, { card, quantity }) => sum + (card.aceSpec ? quantity : 0), 0),
    outOfRotation: lines.filter(({ card }) => !isInRotation(card, marks)).map(({ card }) => card),
    overLimit: [...copies]
      .filter(([, quantity]) => quantity > COPY_LIMIT)
      .map(([nameEn]) => lines.find(({ card }) => card.nameEn === nameEn)!.card),
  };
}
export type DeckSummary = ReturnType<typeof summarizeDeck>;
