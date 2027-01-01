import type { Card } from "@/modules/catalog/domain/card";

export const TEAM_SIZE = 6;

/** Os primeiros Pokémon diferentes da lista, no máximo um time. Só enfeitam a página. */
export const teamOf = (cards: readonly { card: Card }[]) =>
  [
    ...new Map(
      cards.flatMap(({ card }) => (card.pokemonId === null ? [] : [[card.pokemonId, card] as const])),
    ).values(),
  ].slice(0, TEAM_SIZE);
