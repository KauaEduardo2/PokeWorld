import { describe, expect, it } from "vitest";
import { exampleCards, exampleMarks } from "@tests/support/example/data";
import { buildListIndex, readDeckList } from "@/modules/decks/domain/import-list";
import {
  arrangeLines,
  changeQuantity,
  draftFrom,
  filterLibrary,
  libraryOf,
  noFilters,
  parseDraft,
  searchFor,
} from "./builder";

const index = new Map(exampleCards.map((card) => [card.id, card]));
const line = (id: string, quantity = 1) => ({ card: index.get(id)!, quantity });
const ids = (lines: { card: { id: string } }[]) => lines.map(({ card }) => card.id);

describe("montagem", () => {
  it("soma, tira e remove a carta ao chegar a zero, sem mudar a ordem das outras", () => {
    const one = changeQuantity(
      [
        { cardId: "a", quantity: 1 },
        { cardId: "b", quantity: 2 },
      ],
      "a",
      1,
    );
    expect(one).toEqual([
      { cardId: "a", quantity: 2 },
      { cardId: "b", quantity: 2 },
    ]);
    expect(changeQuantity(one, "a", -2)).toEqual([{ cardId: "b", quantity: 2 }]);
    expect(changeQuantity(one, "c", 1).at(-1)).toEqual({ cardId: "c", quantity: 1 });
    expect(changeQuantity(one, "c", -1)).toEqual(one);
  });
  it("deixa a linha evolutiva junta e em ordem, na posição em que a primeira carta entrou, sem depender da quantidade", () => {
    expect(
      ids(
        arrangeLines([
          line("sv06-130", 3),
          line("sv06.5-018", 2),
          line("sv08.5-004"),
          line("sv06.5-020"),
          line("sv06-128", 4),
          line("sv06-129", 4),
        ]),
      ),
    ).toEqual([
      "sv06-128",
      "sv06-129",
      "sv06-130",
      "sv06.5-018",
      "sv08.5-004",
      "sv06.5-020", // Dusknoir foi criado depois de Duskull: a arte não é vizinha
    ]);
  });
  it("ordena cada categoria à sua maneira, seja qual for a carta que entrou primeiro", () => {
    expect(ids(arrangeLines([line("me01-131"), line("sv06-130"), line("sv06-129"), line("me01-119")]))).toEqual([
      "sv06-129",
      "sv06-130",
      "me01-119",
      "me01-131",
    ]);
  });
  it("ordena Treinadores por tipo e, dentro dele, pela entrada", () => {
    expect(
      ids(
        arrangeLines([
          line("me01-166"),
          line("me01-131", 2),
          line("me01-125", 4),
          line("me01-119", 1),
          line("sv10-180"),
        ]),
      ),
    ).toEqual(["me01-119", "me01-131", "me01-125", "me01-166", "sv10-180"]);
  });
});

describe("lista importada", () => {
  const full = { ...index.get("sv06-130")!, id: "sv06-200", number: "200", simpleId: "sv06-130" };
  const open = (text: string, changes: Record<string, object> = {}) => {
    const cards = [...exampleCards, full].map((card) => ({ ...card, ...changes[card.id] }));
    return draftFrom(
      readDeckList(text, buildListIndex(cards), exampleMarks).lines,
      new Map(cards.map((card) => [card.id, card])),
    );
  };
  const sameBoss = { "me02.5-183": { simpleId: "me01-114" }, "me02.5-256": { simpleId: "me01-114" } };

  it("entra na versão simples, junta as que viram a mesma e conta quantas trocou", () => {
    expect(open("1 Dragapult ex TWM 130\n2 Dragapult ex TWM 200")).toEqual({
      cards: [{ cardId: "sv06-130", quantity: 3 }],
      pendingLines: [],
      swapped: 2,
    });
  });
  it("impressão antiga ou desconhecida entra sozinha quando só há uma carta com o nome", () => {
    expect(open("3 Boss's Orders PAL 172\n1 Boss's Orders", sameBoss)).toEqual({
      cards: [{ cardId: "me01-114", quantity: 4 }],
      pendingLines: [],
      swapped: 4,
    });
  });
  it("homônimas, nome que não bate com o número e carta desconhecida ficam pendentes", () => {
    const text = "3 Boss's Orders PAL 172\n3 Dragapult ex TWM 128\n1 Nome Errado TWM 128\n2 Carta Inexistente XXX 1";
    expect(open(text)).toEqual({ cards: [], pendingLines: text.split("\n"), swapped: 0 });
  });
});

describe("rascunho guardado", () => {
  it("volta igual ao que foi guardado", () => {
    const draft = { cards: [{ cardId: "sv06-128", quantity: 4 }], pendingLines: ["1 X"] };
    expect(parseDraft(JSON.stringify(draft))).toEqual(draft);
  });
  it("limita uma quantidade absurda, que travaria a página", () => {
    expect(parseDraft('{"cards":[{"cardId":"a","quantity":1e12}],"pendingLines":[]}')?.cards).toEqual([
      { cardId: "a", quantity: 999 },
    ]);
  });
  it.each([
    null,
    "",
    "{",
    "[]",
    '{"cards":[{"cardId":1,"quantity":1}],"pendingLines":[]}',
    '{"cards":[{"cardId":"a","quantity":0}],"pendingLines":[]}',
    '{"cards":[],"pendingLines":[1]}',
    '{"cards":[{"cardId":"a","quantity":1},{"cardId":"a","quantity":1}],"pendingLines":[]}',
  ])("ignora conteúdo inválido: %s", (text) => expect(parseDraft(text)).toBeNull());
});

describe("catálogo do Deck Builder", () => {
  const special = { ...index.get("sv06-130")!, id: "sv06-200", simpleId: "sv06-130" };
  const library = libraryOf([special, ...exampleCards]);
  const names = (changes: Partial<typeof noFilters>) =>
    filterLibrary(library, { ...noFilters, ...changes }).map((card) => card.id);

  it("tem uma versão por carta, só da rotação", () => {
    expect(library.map((card) => card.id)).not.toContain("sv06-200");
    expect(library.map((card) => card.id)).not.toContain("sv04-139");
  });
  it("sem filtro mostra tudo: Pokémon, Treinador e Energia, nessa ordem, com as básicas antes", () => {
    const special = { ...index.get("mee-005")!, id: "me04-086", nameEn: "Nitro Fire Energy", basicEnergy: false };
    const all = filterLibrary([special, ...library].reverse(), noFilters);
    expect(all).toHaveLength(library.length + 1);
    expect(filterLibrary([special, ...library], noFilters).at(-1)).toBe(special);
    expect([...new Set(all.map((card) => card.category))]).toEqual(["pokemon", "trainer", "energy"]);
  });
  it("combina busca, tipo de energia, estágio e tipo de treinador", () => {
    expect(names({ energyType: "dragon" })).toEqual(["sv06-128", "sv06-129", "sv06-130"]);
    expect(names({ energyType: "dragon", stage: "basic" })).toEqual(["sv06-128"]);
    expect(names({ search: "TWM 129" })).toEqual(["sv06-129"]);
    expect(names({ category: "trainer", kind: "ace-spec" }).sort()).toEqual(
      ["sv05-152", "sv06-165", "sv08-176", "sv08.5-119"].sort(),
    );
    expect(names({ category: "trainer", kind: "tool" }).sort()).toEqual(["me01-166", "sv05-152"]);
    expect(names({ category: "energy", kind: "special" })).toEqual([]);
    expect(names({ category: "energy", kind: "basic" })).toHaveLength(5);
  });
  it("ordena por nome quando pedido", () => {
    const sorted = filterLibrary(library, { ...noFilters, category: "pokemon", order: "name" }).map(
      (card) => card.name,
    );
    expect(sorted).toEqual([...sorted].sort((a, b) => a.localeCompare(b, "pt-BR")));
  });
  it("tira da linha pendente o nome a procurar", () => {
    expect(["4 Nest Ball SVI 181", "2x Nest Ball", "Nest Ball", "1 Dragapult ex TWM 130 PH"].map(searchFor)).toEqual([
      "Nest Ball",
      "Nest Ball",
      "Nest Ball",
      "Dragapult ex",
    ]);
  });
});
