import type { Card } from "@/modules/catalog/domain/card";
import { normalizeText } from "@/shared/text";
import type { DeckCard } from "./deck";

const MIN_TYPED = 3;

const words = (text: string) =>
  normalizeText(text)
    .replace(/[^\p{L}\p{N}']+/gu, " ")
    .trim();
/** "Mega Charizard X ex" e "Charizard" falam do mesmo Pokémon: "mega", a versão da mega e "ex" não identificam ninguém. */
const core = (text: string) =>
  words(text)
    .replace(/^(.*\bmega .+) [xyz]( ex)?$/, "$1")
    .split(" ")
    .filter((word) => word !== "mega" && word !== "ex")
    .join(" ");
const withoutEx = (text: string) =>
  words(text)
    .replace(/ ex( |$)/, "$1")
    .trim();
/** "Team Rocket's Mewtwo ex" e "Teal Mask Ogerpon ex" também são achados só pelo nome do Pokémon. */
const withoutOwner = (nameEn: string) => nameEn.replace(/^(.*['’]s |\w+ Mask )/, "");

type CoverEntry = { card: Card; names: { core: string; full: string }[]; ex: boolean; mega: boolean };
export type CoverIndex = readonly CoverEntry[];

export function buildCoverIndex(catalog: readonly Card[]): CoverIndex {
  return catalog
    .filter((card) => card.pokemonId !== null && card.image)
    .map((card) => ({
      card,
      names: [...new Set([card.name, card.nameEn, withoutOwner(card.nameEn)])].map((name) => ({
        core: core(name),
        full: withoutEx(name),
      })),
      ex: / ex( |$)/.test(words(card.nameEn)),
      mega: words(card.nameEn).startsWith("mega "),
    }));
}

/** Melhor primeiro: compara as notas na ordem em que aparecem. */
function best(rated: { card: Card; rating: number[] }[]) {
  const compare = (a: number[], b: number[]) =>
    a.reduce((result, value, position) => result || b[position]! - value, 0);
  return rated.toSorted((a, b) => compare(a.rating, b.rating))[0]?.card ?? null;
}

/**
 * Carta que ilustra a venda. O nome escrito decide; sem Pokémon nele, vale o principal da lista.
 * Só enfeita a tela: nunca define carta da lista.
 */
export function findCover(deckName: string, cards: readonly DeckCard[], index: CoverIndex): Card | null {
  const quantities = new Map(cards.map(({ cardId, quantity }) => [cardId, quantity]));
  const typed = ` ${withoutEx(deckName)} `;
  const typedCore = core(deckName);
  const wantsMega = typed.includes(" mega ");
  const preference = ({ card, ex }: CoverEntry) => [Number(quantities.has(card.id)), Number(ex)];

  const mentioned = index.flatMap((entry) =>
    entry.names.flatMap((name) => {
      const position = ` ${typedCore} `.indexOf(` ${name.core} `);
      if (position < 0) return [];
      return [
        {
          card: entry.card,
          rating: [
            -position,
            name.core.length,
            Number(wantsMega && entry.mega),
            Number(typed.includes(` ${name.full} `)),
            ...preference(entry),
          ],
        },
      ];
    }),
  );
  if (mentioned.length > 0) return best(mentioned);

  if (typedCore.length >= MIN_TYPED) {
    const started = index.filter((entry) => entry.names.some((name) => name.core.startsWith(typedCore)));
    if (started.length > 0)
      return best(
        started.map((entry) => ({ card: entry.card, rating: [Number(wantsMega && entry.mega), ...preference(entry)] })),
      );
  }

  return best(
    index
      .filter(({ card }) => quantities.has(card.id))
      .map(({ card, ex }) => ({ card, rating: [Number(ex), quantities.get(card.id)!] })),
  );
}
