import { matchesSearch } from "@/shared/text";

export type CardCategory = "pokemon" | "trainer" | "energy";

export type Card = {
  id: string;
  name: string;
  nameEn: string;
  set: string;
  setCode: string;
  number: string;
  /** Total impresso da expansão: zero nas promocionais, `null` antes da primeira sincronização. */
  setTotal: number | null;
  category: CardCategory;
  /** Marca de regulação. Energia básica não tem. */
  mark: string | null;
  basicEnergy: boolean;
  /** Número da arte na PokéAPI; só Pokémon. */
  pokemonId: number | null;
  /** Tipo de energia do Pokémon, em inglês e minúsculas, como "dragon"; define a cor da cena. */
  energyType: string | null;
  /** Endereço de uma das fontes liberadas; ver integrations/card-images. */
  image: string | null;
  /** Em full art, promocional e afins: a impressão comum da mesma carta. `null` se já é comum ou se não há outra. Só `loadCatalog` preenche. */
  commonId: string | null;
  /** A única impressão desta carta que o Deck Builder mostra, que pode ser ela mesma. `null` se nenhuma está em uso e na rotação. Só `loadCatalog` preenche. */
  simpleId: string | null;
  /** "basic", "stage1" ou "stage2"; só Pokémon. */
  stage: string | null;
  /** "supporter", "item", "tool" ou "stadium"; só Treinador. */
  trainerType: string | null;
  /** `null` antes da primeira sincronização. */
  aceSpec: boolean | null;
  /** O custo definido pelo negócio ou, sem ele, o padrão. */
  costCents: number;
  /** Ainda no valor padrão, à espera de alguém conferir. Energia básica não entra: o padrão dela já é o custo certo. */
  standardCost: boolean;
};

/** Valores definidos pelo usuário: energia básica costuma ser dada de graça. */
const STANDARD_COST_CENTS = 50;
const EX_COST_CENTS = 500;
const BASIC_ENERGY_COST_CENTS = 1;

/** Pokémon ex, em qualquer impressão. O nome em inglês sempre termina assim; o em português, nem sempre. */
const isEx = (card: Pick<Card, "category" | "nameEn">) => card.category === "pokemon" && card.nameEn.endsWith(" ex");

const standardCents = (card: Pick<Card, "category" | "nameEn" | "basicEnergy">) =>
  card.basicEnergy ? BASIC_ENERGY_COST_CENTS : isEx(card) ? EX_COST_CENTS : STANDARD_COST_CENTS;

/** Aplica o custo do negócio à carta; `null` volta ao padrão. */
export const withCost = (card: Omit<Card, "costCents" | "standardCost">, ownCents: number | null): Card => ({
  ...card,
  costCents: ownCents ?? standardCents(card),
  standardCost: ownCents === null && !card.basicEnergy,
});

/** O custo definido pelo negócio; `null` quando a carta está no custo padrão. */
export type OwnCost = { cardId: string; costCents: number | null };

export const printName = (card: Pick<Card, "name" | "setCode" | "number">) =>
  `${card.name} ${card.setCode} ${card.number}`;

export type CardIndex = ReadonlyMap<string, Card>;

export const categoryLabels: Record<CardCategory, string> = {
  pokemon: "Pokémon",
  trainer: "Treinador",
  energy: "Energia",
};
export const energyTypeLabels: Readonly<Record<string, string>> = {
  grass: "Grama",
  fire: "Fogo",
  water: "Água",
  lightning: "Raios",
  psychic: "Psíquico",
  fighting: "Luta",
  darkness: "Escuridão",
  metal: "Metal",
  dragon: "Dragão",
  colorless: "Incolor",
};
/** Na ordem em que os jogadores costumam listar. */
export const trainerTypeLabels: Readonly<Record<string, string>> = {
  supporter: "Apoiador",
  item: "Item",
  tool: "Ferramenta",
  stadium: "Estádio",
};
export const categories = Object.keys(categoryLabels) as CardCategory[];

/** As expansões de algumas cartas, em ordem alfabética. */
export const setNames = (cards: readonly Card[]) =>
  [...new Set(cards.map((card) => card.set))].sort((a, b) => a.localeCompare(b, "pt-BR"));

export const isInRotation = (card: Pick<Card, "mark" | "basicEnergy">, marks: readonly string[]) =>
  card.basicEnergy || (card.mark !== null && marks.includes(card.mark));

/** Outras impressões da mesma carta, que valem o mesmo no jogo. */
export const otherPrints = (card: Card, cards: readonly Card[]) =>
  card.simpleId === null ? [] : cards.filter((other) => other.id !== card.id && other.simpleId === card.simpleId);

/** As cartas que enfeitam o topo de Cartas: as mais caras da lista, um Pokémon de cada; sem Pokémon nela, as primeiras. */
export function showcaseOf(cards: readonly Card[]) {
  const pokemon = new Map<number, Card>();
  for (const card of cards.toSorted((a, b) => b.costCents - a.costCents)) {
    if (card.pokemonId !== null && !pokemon.has(card.pokemonId)) pokemon.set(card.pokemonId, card);
  }
  return (pokemon.size > 0 ? [...pokemon.values()] : cards).slice(0, 3);
}

/** O que toda lista de cartas deixa filtrar. Vazio não filtra. */
export type BasicFilter = { search: string; set: string; category: string };
export const matchesCard = (card: Card, { search, set, category }: BasicFilter) =>
  (!set || card.set === set) &&
  (!category || card.category === category) &&
  (!search || matchesSearch(search, card.name, card.nameEn, card.setCode, card.number));

export type CardFilter = BasicFilter & { situation: string };

/** `needed` são as cartas das encomendas abertas: as únicas cujo custo importa agora. */
export function filterCards(
  cards: readonly Card[],
  filter: CardFilter,
  marks: readonly string[],
  needed: ReadonlySet<string>,
) {
  return cards.filter(
    (card) =>
      matchesCard(card, filter) &&
      (filter.situation !== "padrao-em-aberto" || (card.standardCost && needed.has(card.id))) &&
      (filter.situation !== "custo-padrao" || card.standardCost) &&
      (filter.situation !== "fora-da-rotacao" || !isInRotation(card, marks)),
  );
}
