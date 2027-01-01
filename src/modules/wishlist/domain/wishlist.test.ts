import { describe, expect, it } from "vitest";
import { exampleCards, exampleMarks } from "@tests/support/example/data";
import { TEAM_SIZE, teamOf } from "@/modules/decks/domain/team";
import { buildImport, buildListIndex, readDeckList } from "@/modules/decks/domain/import-list";
import {
  bestColumns,
  CARD_HEIGHT,
  CARD_WIDTH,
  MAX_WISHLIST_CARDS,
  wishlistCards,
  wishlistLayout,
  withoutCommon,
} from "./wishlist";

const common = exampleCards.find((card) => card.id === "sv06-130")!;
const fullArt = { ...common, id: "sv06-200", number: "200", commonId: common.id };
const alone = { ...common, id: "sv06-201", number: "201", nameEn: "Outra ex", name: "Outra ex" };
const cards = [...exampleCards, fullArt, alone];
const index = new Map(cards.map((card) => [card.id, card]));
const ids = (list: ReturnType<typeof wishlistCards>) => list.map(({ card, quantity }) => [card.id, quantity]);

describe("wishlist", () => {
  const list = [
    { cardId: "sv06-200", quantity: 2 },
    { cardId: "sv06-128", quantity: 1 },
    { cardId: "sv06-130", quantity: 1 },
    { cardId: "sv06-201", quantity: 1 },
  ];

  it("mantém as impressões pedidas ou troca todas pelas comuns, somando as que viram a mesma", () => {
    expect(ids(wishlistCards(list, index, false))).toEqual([
      ["sv06-200", 2],
      ["sv06-128", 1],
      ["sv06-130", 1],
      ["sv06-201", 1],
    ]);
    expect(ids(wishlistCards(list, index, true))).toEqual([
      ["sv06-130", 3],
      ["sv06-128", 1],
      ["sv06-201", 1],
    ]);
  });
  it("aponta a especial que não tem versão comum", () => {
    expect(withoutCommon(wishlistCards(list, index, true)).map((card) => card.id)).toEqual(["sv06-201"]);
  });
  it("leva ao topo um Pokémon de cada, na ordem da lista e no limite de um time", () => {
    const card = (id: string, pokemonId: number | null) => ({ card: { ...common, id, pokemonId }, quantity: 1 });
    expect(
      teamOf([card("a", 887), card("b", null), card("c", 887), card("d", 885)]).map(({ pokemonId }) => pokemonId),
    ).toEqual([887, 885]);
    expect(teamOf(Array.from({ length: 9 }, (_, position) => card(`${position}`, position + 1)))).toHaveLength(
      TEAM_SIZE,
    );
  });
  it("lê linha sem quantidade só na lista avulsa, sem esperar 60 cartas", () => {
    const listIndex = buildListIndex(cards);
    const text = "Dreepy TWM 128\n2 Dragapult ex TWM 200";
    const loose = readDeckList(text, listIndex, exampleMarks, { loose: true });
    expect(buildImport(loose.lines, {}).cards).toEqual([
      { cardId: "sv06-128", quantity: 1 },
      { cardId: "sv06-200", quantity: 2 },
    ]);
    expect(loose).toMatchObject({ size: 3, sizeMatches: true });
    expect(loose.lines[0]!.raw).toBe("Dreepy TWM 128");
    expect(readDeckList(text, listIndex, exampleMarks)).toMatchObject({
      sizeMatches: false,
      lines: [{ status: "unread" }, { status: "accepted" }],
    });
  });
  it("reduz a imagem grande para caber no limite do iPhone", () => {
    expect(wishlistLayout(24, 6).scale).toBe(1);
    const { width, height, scale } = wishlistLayout(MAX_WISHLIST_CARDS, 12);
    expect(width * scale * height * scale).toBeLessThanOrEqual(16_000_001);
  });
  it("escolhe a arrumação que deixa as cartas maiores na tela", () => {
    const wide = { width: 1610, height: 790 };
    const phone = { width: 340, height: 640 };
    expect([1, 2, 6, 25].map((count) => bestColumns(count, wide))).toEqual([1, 2, 3, 9]);
    expect([1, 2, 6, 25].map((count) => bestColumns(count, phone))).toEqual([1, 1, 2, 5]);
  });
  it("arruma em linhas, com a última centralizada", () => {
    const { width, height, places } = wishlistLayout(5, 3);
    expect([width, height]).toEqual([3 * CARD_WIDTH + 60, 2 * CARD_HEIGHT + 30]);
    expect(places.map(({ x, y }) => [x, y])).toEqual([
      [0, 0],
      [630, 0],
      [1260, 0],
      [315, 868],
      [945, 868],
    ]);
    expect(wishlistLayout(1, 1)).toEqual({
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      places: [{ x: 0, y: 0 }],
      scale: 1,
    });
  });
});
