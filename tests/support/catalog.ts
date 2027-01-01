import { isInRotation } from "@/modules/catalog/domain/card";
import { exampleCards, exampleMarks } from "./example/data";

/** Catálogo dos testes: as cartas de exemplo em rotação e três que só interessam à importação e à wishlist. `retired` acrescenta cartas fora dela. */
export function testCatalog(retired: readonly string[] = []) {
  const like = (id: string, changes: object) => ({ ...exampleCards.find((card) => card.id === id)!, ...changes });
  const cards = [
    ...exampleCards.filter((card) => isInRotation(card, exampleMarks) || retired.includes(card.id)),
    like("me02.5-183", {
      id: "me02.5-142",
      number: "142",
      name: "Fezandipiti ex",
      nameEn: "Fezandipiti ex",
      category: "pokemon",
      stage: "basic",
      trainerType: null,
      pokemonId: 1016,
      energyType: "darkness",
      image: "https://assets.tcgdex.net/pt/me/me02.5/142",
    }),
    like("sv06-130", { id: "sv06-200", number: "200", image: "https://assets.tcgdex.net/pt/sv/sv06/200" }),
    like("mee-005", {
      id: "mee-013",
      number: "013",
      nameEn: "Basic Psychic Energy",
      image: "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/MEE/MEE_013_R_PT_LG.png",
    }),
  ];
  const setId = (id: string) => id.slice(0, id.lastIndexOf("-"));
  const sets = new Map(
    cards.map((card) => [
      setId(card.id),
      {
        id: setId(card.id),
        nameEn: card.set,
        namePt: card.set,
        code: card.setCode,
        releaseDate: new Date("2026-01-01"),
        printedTotal: card.setTotal,
      },
    ]),
  );
  return {
    sets: [...sets.values()],
    cards: cards.map((card) => ({
      id: card.id,
      setId: setId(card.id),
      number: card.number,
      nameEn: card.nameEn,
      namePt: card.name,
      category: card.category,
      regulationMark: card.mark,
      isBasicEnergy: card.basicEnergy,
      artworkId: card.pokemonId,
      energyType: card.energyType,
      imageUrl: card.image,
      gameplayKey: card.nameEn === "Dragapult ex" ? "dragapult-ex" : null,
      stage: card.stage,
      trainerType: card.trainerType,
      isAceSpec: card.aceSpec,
    })),
  };
}
