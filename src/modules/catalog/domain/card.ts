import { matchesSearch } from "@/shared/text";

export type CardCategory = "pokemon" | "trainer" | "energy";

export type Card = {
  id: string;
  name: string;
  nameEn: string;
  set: string;
  setCode: string;
  number: string;
  category: CardCategory;
  /** Marca de regulação. Energia básica não tem. */
  mark: string | null;
  basicEnergy: boolean;
  /** Número da arte na PokéAPI; só Pokémon. */
  pokemonId: number | null;
  hasImage: boolean;
  /** Custo ausente é diferente de zero. */
  costCents: number | null;
};

export type CardIndex = ReadonlyMap<string, Card>;

export const categoryLabels: Record<CardCategory, string> = {
  pokemon: "Pokémon",
  trainer: "Treinador",
  energy: "Energia",
};
export const categories = Object.keys(categoryLabels) as CardCategory[];

export const isInRotation = (card: Pick<Card, "mark" | "basicEnergy">, marks: readonly string[]) =>
  card.basicEnergy || (card.mark !== null && marks.includes(card.mark));

export type CardFilter = { search: string; set: string; category: string; situation: string };

export function filterCards(cards: readonly Card[], filter: CardFilter, marks: readonly string[]) {
  return cards.filter(
    (card) =>
      matchesSearch(filter.search, card.name, card.nameEn, card.setCode, card.number) &&
      (!filter.set || card.set === filter.set) &&
      (!filter.category || card.category === filter.category) &&
      (filter.situation !== "sem-custo" || card.costCents === null) &&
      (filter.situation !== "fora-da-rotacao" || !isInRotation(card, marks)),
  );
}
