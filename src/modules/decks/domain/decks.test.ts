import { describe, expect, it } from "vitest";
import { exampleCards, exampleMarks } from "@tests/support/example/data";
import { summarizeDeck, type DeckList } from "./deck";
import { buildImport, buildListIndex, readDeckList } from "./import-list";

const index = new Map(exampleCards.map((card) => [card.id, card]));
const summary = (deck: Pick<DeckList, "cards" | "pendingLines">) => summarizeDeck(deck, index, exampleMarks);
const read = (text: string, cards = exampleCards) => readDeckList(text, buildListIndex(cards), exampleMarks);
const only = (text: string) => read(text).lines[0]!;

describe("resumo do deck", () => {
  it("soma o custo conforme a conta à mão", () => {
    const deck = {
      cards: [
        { cardId: "sv06-130", quantity: 3 },
        { cardId: "mee-005", quantity: 2 },
      ],
      pendingLines: [],
    };
    expect(summary(deck)).toMatchObject({ size: 5, costCents: 5590 }); // 3 x 18,50 + 2 x 0,20
  });
  it("deixa o custo incompleto com linha pendente ou lista vazia", () => {
    expect(summary({ cards: [], pendingLines: ["1 X"] }).costCents).toBeNull();
    expect(summary({ cards: [], pendingLines: [] }).costCents).toBeNull();
  });
  it("soma o custo padrão e aponta quais cartas o usam", () => {
    const deck = summary({
      cards: [
        { cardId: "me01-086", quantity: 2 },
        { cardId: "sv06-130", quantity: 1 },
      ],
      pendingLines: [],
    });
    expect(deck.costCents).toBe(2850); // 2 x 5,00 + 18,50
    expect(deck.standardCost.map((card) => card.id)).toEqual(["me01-086"]);
  });
  it("conta cópias pelo nome, somando impressões e poupando energia básica", () => {
    const over = summary({
      cards: [
        { cardId: "me01-114", quantity: 3 },
        { cardId: "me02.5-183", quantity: 2 },
        { cardId: "mee-005", quantity: 20 },
      ],
      pendingLines: [],
    });
    expect(over.overLimit.map((card) => card.nameEn)).toEqual(["Boss's Orders"]);
  });
});

describe("leitura de lista", () => {
  it("aceita só quando sigla, número e nome batem", () => {
    expect(only("4 Dreepy TWM 128")).toMatchObject({ quantity: 4, status: "accepted", cardId: "sv06-128" });
    expect(only("1 Budew PRE 4")).toMatchObject({ status: "accepted", cardId: "sv08.5-004" });
    expect(only("4 Determinação da Lílian MEG 119")).toMatchObject({ status: "accepted", cardId: "me01-119" });
    expect(only("4 Lillie’s Determination MEG 119")).toMatchObject({ status: "accepted", cardId: "me01-119" });
  });
  it.each(["7 Basic {P} Energy MEE 5", "7 Basic Psychic Energy", "7 Psychic Energy SVE 5", "7 Energia Psíquica"])(
    "reconhece %s",
    (text) => {
      expect(only(text)).toMatchObject({ quantity: 7, status: "accepted", cardId: "mee-005" });
    },
  );
  it("usa a impressão pedida da energia, e a mais nova quando não a tem", () => {
    const old = exampleCards.find((card) => card.id === "mee-005")!;
    const cards = [old, { ...old, id: "mee-013", number: "013", nameEn: "Basic Psychic Energy" }];
    const id = (text: string) => read(text, cards).lines[0]!.cardId;
    expect(
      [
        "3 Psychic Energy MEE 13",
        "3 Basic {P} Energy MEE 13",
        "3 Psychic Energy MEE 5",
        "3 Psychic Energy SVE 5",
        "3 Fire Energy MEE 13",
      ].map(id),
    ).toEqual(["mee-013", "mee-013", "mee-005", "mee-005", null]);
  });
  it("lê siglas que começam com número e as promocionais do TCG Live", () => {
    const base = exampleCards.find((card) => card.id === "sv06-128")!;
    const cards = [
      { ...base, id: "30th-B", setCode: "30C", number: "B" },
      { ...base, id: "30th-005", setCode: "30C", number: "005" },
      { ...base, id: "svp-149", setCode: "SVP", number: "149" },
    ];
    const id = (text: string) => read(text, cards).lines[0]!.cardId;
    expect(["1 Dreepy 30C B", "1 Dreepy 30C 5", "1 Dreepy PR-SV 149", "1 Dreepy SVP 149 PH"].map(id)).toEqual([
      "30th-B",
      "30th-005",
      "svp-149",
      "svp-149",
    ]);
  });
  it("nome divergente pede escolha, com as duas possibilidades", () => {
    expect(only("3 Dragapult ex TWM 128")).toMatchObject({
      status: "choose",
      cardId: null,
      options: ["sv06-130", "sv06-128"],
    });
  });
  it("impressão antiga oferece as válidas sem escolher", () => {
    expect(only("3 Boss's Orders PAL 172")).toMatchObject({
      status: "choose",
      cardId: null,
      options: ["me01-114", "me02.5-183", "me02.5-256"],
    });
  });
  // Regressão: "4 Pokégear 3.0 SVI 186" entrava no Deck Builder e ficava pendente na venda.
  it.each(["3 Boss's Orders PAL 172", "3 Boss's Orders", "3 Boss's Orders MEG 999"])(
    "aceita a versão simples quando todas as opções são a mesma carta, sem impedir outra escolha: %s",
    (text) => {
      const cards = exampleCards.map((card) =>
        card.nameEn === "Boss's Orders" ? { ...card, simpleId: "me01-114" } : card,
      );
      const { lines } = read(text, cards);
      expect(lines[0]).toMatchObject({
        status: "accepted",
        cardId: "me01-114",
        options: ["me01-114", "me02.5-183", "me02.5-256"],
        reason: expect.stringContaining("MEG 114"),
      });
      expect(buildImport(lines, {})).toEqual({ cards: [{ cardId: "me01-114", quantity: 3 }], pendingLines: [] });
      expect(buildImport(lines, { [text]: "me02.5-256" }).cards).toEqual([{ cardId: "me02.5-256", quantity: 3 }]);
      expect(buildImport(lines, { [text]: "sv06-130" }).cards).toEqual([{ cardId: "me01-114", quantity: 3 }]); // opção que não foi oferecida
    },
  );
  it("nome que não bate com o número continua com a pessoa, mesmo com uma só carta possível", () => {
    const cards = exampleCards.map((card) =>
      card.nameEn === "Boss's Orders" ? { ...card, simpleId: "me01-114" } : card,
    );
    expect(read("3 Boss's Orders TWM 128", cards).lines[0]).toMatchObject({ status: "choose", cardId: null });
  });
  it("carta sem versão válida não é aceita", () => {
    expect(only("4 Gholdengo ex PAR 139")).toMatchObject({ status: "not-found", cardId: null });
  });
  it.each(["anotação solta", "0 Dreepy TWM 128", "99 Dreepy TWM 128"])("mostra a linha não lida: %s", (text) => {
    expect(only(text)).toMatchObject({ raw: text, status: "unread" });
  });
  it("ignora títulos, mas confere o total declarado", () => {
    const result = read("Pokémon: 1\n4 Dreepy TWM 128\n\nTrainer: 1\n4 Ultra Ball MEG 131\nTotal Cards: 60");
    expect(result.lines).toHaveLength(2);
    expect(result).toMatchObject({ size: 8, declaredTotal: 60, sizeMatches: false });
  });
  it("junta repetidas e nunca descarta pendentes", () => {
    const { lines } = read("2 Dreepy TWM 128\n2 Dreepy TWM 128\n3 Boss's Orders PAL 172\ntexto solto");
    expect(buildImport(lines, {})).toEqual({
      cards: [{ cardId: "sv06-128", quantity: 4 }],
      pendingLines: ["3 Boss's Orders PAL 172", "texto solto"],
    });
    expect(buildImport(lines, { "3 Boss's Orders PAL 172": "me01-114" }).cards).toContainEqual({
      cardId: "me01-114",
      quantity: 3,
    });
    expect(buildImport(lines, { "3 Boss's Orders PAL 172": "sv06-130" }).pendingLines).toHaveLength(2); // opção que não foi oferecida
  });
});
