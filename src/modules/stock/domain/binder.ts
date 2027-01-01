import { energyTypeLabels, trainerTypeLabels, type Card } from "@/modules/catalog/domain/card";
import { copiesOf, type StockIndex } from "./stock";

/** Bolsos de uma página: três por três. */
export const POCKETS = 9;

export const arrangements = [
  ["", "Expansão"],
  ["tipo", "Tipo"],
  ["custo", "Maior custo"],
] as const;

const BASIC_ENERGIES = "Energias básicas";
export const EVERY_CARD = "Todas as cartas";

export type OwnedCard = { card: Card; copies: number };
export type BinderSection = {
  name: string;
  /** Expansão, tipo de energia ou nada: diz qual marca abre o fichário só dela. */
  mark: { kind: "set" } | { kind: "energy"; type: string } | null;
  /** Primeira página dela. */
  page: number;
  cards: OwnedCard[];
};
export type BinderPage = { section: BinderSection; first: boolean; cards: OwnedCard[] };
/** `sections` traz todas, para escolher; as páginas podem ser só de uma. */
export type Binder = { pages: BinderPage[]; sections: BinderSection[]; only: BinderSection | null };

type Group = Pick<BinderSection, "name" | "mark">;

const typeGroups: Group[] = [
  ...Object.entries(energyTypeLabels).map(([type, name]): Group => ({ name, mark: { kind: "energy", type } })),
  ...["Outros Pokémon", ...Object.values(trainerTypeLabels), "Outros Treinadores", "Energias especiais"].map(
    (name): Group => ({ name, mark: null }),
  ),
];
function typeOf(card: Card) {
  if (card.category === "pokemon") return energyTypeLabels[card.energyType ?? ""] ?? "Outros Pokémon";
  if (card.category === "trainer") return trainerTypeLabels[card.trainerType ?? ""] ?? "Outros Treinadores";
  return "Energias especiais";
}

/** O número da carta é texto: "10" vem depois de "9", e "B" depois dos números. */
const numbers = new Intl.Collator("pt-BR", { numeric: true });
const byNumber = (a: OwnedCard, b: OwnedCard) => numbers.compare(a.card.number, b.card.number);

/** O catálogo já traz as expansões da mais nova para a mais antiga; aqui só se acerta a ordem dos números. */
function bySet(cards: readonly OwnedCard[]) {
  const sets = Map.groupBy(cards, ({ card }) => card.set);
  return [...sets].map(([name, owned]) => ({ name, mark: { kind: "set" } as const, cards: owned.toSorted(byNumber) }));
}

function groupsOf(cards: readonly OwnedCard[], order: string): Omit<BinderSection, "page">[] {
  const sets = bySet(cards);
  if (order !== "tipo" && order !== "custo") return sets;
  const natural = sets.flatMap((set) => set.cards);
  if (order === "custo")
    return [{ name: EVERY_CARD, mark: null, cards: natural.toSorted((a, b) => b.card.costCents - a.card.costCents) }];
  const types = Map.groupBy(natural, ({ card }) => typeOf(card));
  return typeGroups.map((group) => ({ ...group, cards: types.get(group.name) ?? [] }));
}

/**
 * Divide o que há no estoque em páginas de nove bolsos. Cada expansão ou tipo começa em página nova;
 * as energias básicas ficam sempre no fim. `only` deixa uma seção só; nome desconhecido não filtra.
 */
export function buildBinder(
  cards: readonly Card[],
  stock: StockIndex,
  { order, only }: { order: string; only: string },
): Binder {
  const owned = cards.map((card) => ({ card, copies: copiesOf(stock, card.id) })).filter(({ copies }) => copies > 0);
  const basics = owned.filter(({ card }) => card.basicEnergy).toSorted(byNumber);
  const groups = [
    ...groupsOf(
      owned.filter(({ card }) => !card.basicEnergy),
      order,
    ),
    { name: BASIC_ENERGIES, mark: null, cards: basics },
  ].filter((group) => group.cards.length > 0);

  const paginate = (list: readonly Omit<BinderSection, "page">[]) => {
    const pages: BinderPage[] = [];
    const sections = list.map((group) => {
      const section: BinderSection = { ...group, page: pages.length + 1 };
      for (let start = 0; start < section.cards.length; start += POCKETS)
        pages.push({ section, first: start === 0, cards: section.cards.slice(start, start + POCKETS) });
      return section;
    });
    return { pages, sections };
  };
  const whole = paginate(groups);
  const chosen = groups.filter((group) => group.name === only);
  if (chosen.length === 0) return { ...whole, only: null };
  const alone = paginate(chosen);
  return { pages: alone.pages, sections: whole.sections, only: alone.sections[0]! };
}

/** A página do endereço, ou a mais próxima que existe. */
export function nearestPage(text: string, last: number) {
  const page = Number.parseInt(text, 10);
  return Number.isNaN(page) ? 1 : Math.min(Math.max(page, 1), Math.max(last, 1));
}

/** Faces do fichário que não são páginas: capa por fora (-1) e por dentro (0). A de número `last + 1` é a contracapa. */
export const COVER = -1;
export const INSIDE = 0;

/** O que se vê: uma página por vez ou duas, com as pares à esquerda, como em um livro. A página 0 é o fichário fechado. */
type Spread = { left: number | null; right: number };
export function spreadOf(page: number, two: boolean): Spread {
  if (page === 0) return { left: null, right: COVER };
  if (!two) return { left: null, right: page };
  const left = page - (page % 2);
  return { left, right: left + 1 };
}
export const sameSpread = (a: number, b: number, two: boolean) => spreadOf(a, two).right === spreadOf(b, two).right;

/** As páginas de cartas que estão à vista. */
export const visiblePages = (page: number, two: boolean, last: number) => {
  const { left, right } = spreadOf(page, two);
  return [left, right].filter((face): face is number => face !== null && face > INSIDE && face <= Math.max(last, 1));
};

/** Para onde vai uma virada; `null` quando não há mais o que virar. */
export function turnFrom(page: number, direction: 1 | -1, last: number, two: boolean): number | null {
  if (page === 0) return direction > 0 ? 1 : null;
  const target = two ? page - (page % 2) + direction * 2 : page + direction;
  const reached = target === 0 && page > 1 ? 1 : target;
  return reached < 1 || reached > last ? null : reached;
}
