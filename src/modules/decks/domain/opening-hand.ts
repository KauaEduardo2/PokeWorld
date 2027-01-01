import type { Card } from "@/modules/catalog/domain/card";
import { countCopies, DECK_SIZE, type DeckLine } from "./deck";

export const HAND_SIZE = 7;
export const PRIZE_COUNT = 6;

/** Um número de 0, inclusive, a 1, exclusive, como o de `Math.random`. */
type Random = () => number;

/** Fisher-Yates: todas as ordens têm a mesma chance. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const order = [...items];
  for (let last = order.length - 1; last > 0; last--) {
    const picked = Math.floor(random() * (last + 1));
    [order[last], order[picked]] = [order[picked]!, order[last]!];
  }
  return order;
}

/** Começo da partida: a mão, os prêmios e o resto do deck, que se compra do início para o fim. */
export type Deal = { hand: Card[]; prizes: Card[]; pile: Card[] };

export function dealFrom(lines: readonly DeckLine[], random: Random): Deal {
  const size = countCopies(lines);
  if (size !== DECK_SIZE) throw new Error(`A mão inicial precisa de ${DECK_SIZE} cartas, e o deck tem ${size}.`);
  const order = shuffle(
    lines.flatMap(({ card, quantity }) => Array<Card>(quantity).fill(card)),
    random,
  );
  const pileStart = HAND_SIZE + PRIZE_COUNT;
  return { hand: order.slice(0, HAND_SIZE), prizes: order.slice(HAND_SIZE, pileStart), pile: order.slice(pileStart) };
}

/** Cartas que não são Básicas e, por habilidade, podem começar o jogo: Cinderace MEG 28. Conferido em 2026-12-31 no texto de todo o catálogo. */
const starterIds: ReadonlySet<string> = new Set(["me01-028"]);

/** Energia básica não é Pokémon Básico. Fóssil também não: na mão, a regra oficial o trata como Item. */
export const isBasicPokemon = (card: Card) => card.category === "pokemon" && card.stage === "basic";
export const isStarter = (card: Card) => starterIds.has(card.id);
const hasUnknownStage = (card: Card) => card.category === "pokemon" && card.stage === null;
const isFossil = (card: Card) => card.trainerType === "item" && card.nameEn.endsWith(" Fossil");

/** O que o deck tem para começar o jogo. `basics` e `fossils` são cópias; `unknown` são os Pokémon sem estágio na fonte: com eles, a chance é incerta. */
export function openingOf(lines: readonly DeckLine[]) {
  const copiesOf = (test: (card: Card) => boolean) => countCopies(lines.filter(({ card }) => test(card)));
  return {
    basics: copiesOf(isBasicPokemon),
    starters: lines.filter(({ card }) => isStarter(card)),
    fossils: copiesOf(isFossil),
    unknown: lines.filter(({ card }) => hasUnknownStage(card)).map(({ card }) => card),
  };
}
export type Opening = ReturnType<typeof openingOf>;

/** Chance exata de nenhuma das `wanted` cartas vir na mão: C(60 − n, 7) ÷ C(60, 7). */
export function noBasicChance(wanted: number) {
  let chance = 1;
  for (let drawn = 0; drawn < HAND_SIZE; drawn++)
    chance *= Math.max(0, DECK_SIZE - wanted - drawn) / (DECK_SIZE - drawn);
  return chance;
}

/** Até "1 em cada 10", a fração é escolhida pela proximidade; a partir daí, é sempre 1 em N. */
export const MAX_PARTS = 10;
const CLOSE_ENOUGH = 0.02;

/** A chance como "1 em cada 5 mãos": a fração mais simples que fica perto. `null` quando é certa ou impossível. */
export function roughOdds(chance: number): { hands: number; of: number } | null {
  if (chance <= 0 || chance >= 1) return null;
  if (chance < 1 / MAX_PARTS) return { hands: 1, of: Math.round(1 / chance) };
  const options = Array.from({ length: MAX_PARTS - 1 }, (_, place) => {
    const of = place + 2;
    const hands = Math.min(of - 1, Math.max(1, Math.round(chance * of)));
    return { hands, of, error: Math.abs(hands / of - chance) };
  });
  const { hands, of } =
    options.find(({ error }) => error < CLOSE_ENOUGH) ??
    options.reduce((best, option) => (option.error < best.error ? option : best));
  return { hands, of };
}

/** Se a mão começa o jogo e com quais cartas. `unsure`: só com um Pokémon de estágio desconhecido. */
export function readHand(hand: readonly Card[]): { kind: "basics" | "starter" | "unsure" | "none"; cards: Card[] } {
  for (const [kind, test] of [
    ["basics", isBasicPokemon],
    ["starter", isStarter],
    ["unsure", hasUnknownStage],
  ] as const) {
    const cards = hand.filter(test);
    if (cards.length > 0) return { kind, cards };
  }
  return { kind: "none", cards: [] };
}
