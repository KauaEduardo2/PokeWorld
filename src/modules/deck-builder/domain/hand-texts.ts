import type { Card } from "@/modules/catalog/domain/card";
import { countCopies } from "@/modules/decks/domain/deck";
import { HAND_SIZE, noBasicChance, readHand, roughOdds, type Opening } from "@/modules/decks/domain/opening-hand";

const inWords = new Intl.ListFormat("pt-BR");
/** "2 Dreepy, Budew e Ultra Bola". */
export const namesOf = (cards: readonly Card[]) =>
  inWords.format(
    [...Map.groupBy(cards, (card) => card.name)].map(([name, same]) =>
      same.length > 1 ? `${same.length} ${name}` : name,
    ),
  );

const countBasics = (count: number) => (count === 1 ? "1 Básico" : `${count} Básicos`);
const percent = (chance: number) =>
  chance > 0 && chance < 0.001
    ? "menos de 0,1%"
    : `${(chance * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

/** `ready`: a mão começa o jogo com um Pokémon Básico. */
export function describeHand(hand: readonly Card[], opening: Opening): { title: string; text: string; ready: boolean } {
  const { kind, cards } = readHand(hand);
  if (kind === "basics")
    return {
      title: cards.length === 1 ? "1 Pokémon Básico" : `${cards.length} Pokémon Básicos`,
      text: namesOf(cards),
      ready: true,
    };
  if (kind === "starter")
    return { title: "Sem Pokémon Básico", text: `Mas ${cards[0]!.name} pode começar o jogo.`, ready: false };
  if (kind === "unsure")
    return {
      title: "Talvez sem Pokémon Básico",
      text: `Confira na carta se ${cards[0]!.name} é Básico.`,
      ready: false,
    };
  if (opening.basics + opening.starters.length + opening.unknown.length === 0)
    return { title: "Este deck não consegue começar", text: "Ele não tem nenhum Pokémon Básico.", ready: false };
  return {
    title: "Sem Pokémon Básico",
    text: `Na partida, você mostra a mão e compra outras ${HAND_SIZE}.`,
    ready: false,
  };
}

function describeShare(chance: number, basics: number) {
  if (basics === 0) return "O deck não tem Pokémon Básico.";
  const odds = roughOdds(chance);
  return `${odds ? `Cerca de ${odds.hands} em cada ${odds.of.toLocaleString("pt-BR")} mãos` : "Toda mão vem com Básico"}. ${countBasics(basics)} no deck.`;
}

/** A chance do deck de abrir sem Básico. Com Pokémon de estágio desconhecido, não arrisca um número. */
export function describeChance({ basics, starters, fossils, unknown }: Opening) {
  const fossilNote = fossils > 0 ? ["Fóssil não conta: na mão, ele é Item."] : [];
  if (unknown.length > 0) {
    return {
      value: "Incerta",
      text: null,
      odds: null,
      notes: [
        `Falta saber se ${unknown.length === 1 ? "é Básico" : "são Básicos"}: ${namesOf(unknown)}.`,
        ...fossilNote,
      ],
    };
  }
  const chance = noBasicChance(basics);
  const withStarters = noBasicChance(basics + countCopies(starters));
  const starterNote =
    starters.length > 0
      ? [
          `${namesOf(starters.map(({ card }) => card))} também ${starters.length === 1 ? "pode" : "podem"} começar o jogo. Com isso, a chance de não conseguir começar cai para ${percent(withStarters)}.`,
        ]
      : [];
  return {
    value: percent(chance),
    text: describeShare(chance, basics),
    odds: roughOdds(chance),
    notes: [...starterNote, ...fossilNote],
  };
}
