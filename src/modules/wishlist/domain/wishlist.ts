import type { Card, CardIndex } from "@/modules/catalog/domain/card";
import { isCommonPrint } from "@/modules/catalog/domain/common-version";
import { resolveCards, type DeckCard } from "@/modules/decks/domain/deck";

/** Mais que isso não é uma lista curta, e as cartas ficariam ilegíveis. */
export const MAX_WISHLIST_CARDS = 60;

export type WishlistCard = { card: Card; quantity: number };

export const printName = (card: Card) => `${card.name} ${card.setCode} ${card.number}`;

/** Cartas a desenhar, na ordem da lista. Duas impressões que viram a mesma comum se juntam em uma só. */
export function wishlistCards(cards: readonly DeckCard[], index: CardIndex, useCommon: boolean): WishlistCard[] {
  const found = new Map<string, WishlistCard>();
  for (const { card: listed, quantity } of resolveCards(cards, index)) {
    const card = (useCommon && listed.commonId !== null && index.get(listed.commonId)) || listed;
    found.set(card.id, { card, quantity: quantity + (found.get(card.id)?.quantity ?? 0) });
  }
  return [...found.values()];
}

export const TEAM_SIZE = 6;

/** Os primeiros Pokémon diferentes da lista, no máximo um time. Só enfeitam a página. */
export const teamOf = (cards: readonly WishlistCard[]) =>
  [...new Map(cards.flatMap(({ card }) => (card.pokemonId === null ? [] : [[card.pokemonId, card] as const]))).values()].slice(0, TEAM_SIZE);

/** Full arts e promocionais que continuam como estão, por não terem versão comum no catálogo. */
export const withoutCommon = (cards: readonly WishlistCard[]) =>
  cards.map(({ card }) => card).filter((card) => !card.basicEnergy && card.commonId === null && card.setTotal !== null && !isCommonPrint(card));

/** Medidas em pixels do arquivo gerado. */
export const CARD_WIDTH = 600;
export const CARD_HEIGHT = 838;
const GAP = 30;
/** O Safari do iPhone não desenha acima de 16,7 milhões de pixels. */
const MAX_PIXELS = 16_000_000;

const span = (size: number, each: number) => size * each + (size - 1) * GAP;

/** Quantas cartas por linha as deixam maiores no espaço da tela. No empate, menos linhas. */
export function bestColumns(count: number, area: { width: number; height: number }) {
  let best = { columns: count, zoom: 0 };
  for (let rows = 1; rows <= count; rows++) {
    const columns = Math.ceil(count / rows);
    const zoom = Math.min(area.width / span(columns, CARD_WIDTH), area.height / span(rows, CARD_HEIGHT));
    if (zoom > best.zoom) best = { columns, zoom };
  }
  return best.columns;
}

/** Posição de cada carta, com a última linha centralizada. `scale` reduz o arquivo quando há cartas demais. */
export function wishlistLayout(count: number, columns: number) {
  const rows = Math.ceil(count / columns);
  const places = Array.from({ length: count }, (_, position) => {
    const row = Math.floor(position / columns);
    const inRow = Math.min(columns, count - row * columns);
    const start = (span(columns, CARD_WIDTH) - span(inRow, CARD_WIDTH)) / 2;
    return { x: start + (position % columns) * (CARD_WIDTH + GAP), y: row * (CARD_HEIGHT + GAP) };
  });
  const [width, height] = [span(columns, CARD_WIDTH), span(rows, CARD_HEIGHT)];
  return { width, height, places, scale: Math.min(1, Math.sqrt(MAX_PIXELS / (width * height))) };
}
