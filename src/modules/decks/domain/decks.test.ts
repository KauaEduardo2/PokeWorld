import { describe, expect, it } from "vitest";
import { exampleCards, exampleDecks, exampleMarks } from "@/modules/example/data";
import { listDecks, setQuantity, summarizeDeck, uniqueSlug, type Deck } from "./deck";
import { buildImport, readDeckList } from "./import-list";

const index = new Map(exampleCards.map((card) => [card.id, card]));
const summary = (deck: Pick<Deck, "cards" | "priceCents" | "pendingLines">) => summarizeDeck(deck, index, exampleMarks);
const read = (text: string) => readDeckList(text, exampleCards, exampleMarks);
const only = (text: string) => read(text).lines[0]!;

describe("resumo do deck", () => {
  it("soma o custo conforme a conta à mão", () => {
    const deck = { cards: [{ cardId: "sv06-130", quantity: 3 }, { cardId: "mee-005", quantity: 2 }], priceCents: 7000, pendingLines: [] };
    expect(summary(deck)).toMatchObject({ size: 5, costCents: 5590, marginCents: 1410 }); // 3 x 18,50 + 2 x 0,20
  });
  it("não calcula margem com carta sem custo ou linha pendente", () => {
    const missing = summary({ cards: [{ cardId: "me01-086", quantity: 1 }], priceCents: 7000, pendingLines: [] });
    expect(missing).toMatchObject({ costCents: null, marginCents: null });
    expect(missing.missingCost.map((card) => card.id)).toEqual(["me01-086"]);
    expect(summary({ cards: [], priceCents: 7000, pendingLines: ["1 X"] }).costCents).toBeNull();
  });
  it("conta cópias pelo nome, somando impressões e poupando energia básica", () => {
    const over = summary({
      cards: [{ cardId: "me01-114", quantity: 3 }, { cardId: "me02.5-183", quantity: 2 }, { cardId: "mee-005", quantity: 20 }],
      priceCents: 0, pendingLines: [],
    });
    expect(over.overLimit.map((card) => card.nameEn)).toEqual(["Boss's Orders"]);
  });
  it("todos os decks de exemplo têm 60 cartas e no máximo 4 cópias", () => {
    for (const deck of exampleDecks) expect(summary(deck)).toMatchObject({ size: 60, overLimit: [] });
  });
});

describe("lista de decks", () => {
  const rows = exampleDecks.map((deck, position) => ({ deck, summary: summary(deck), sold: position }));
  it("põe custo incompleto no fim", () => {
    for (const sort of ["custo", "margem"]) {
      expect(listDecks(rows, { search: "", situation: "", sort }).at(-1)?.deck.slug).toBe("mega-gardevoir");
    }
  });
  it("separa os que têm aviso", () => {
    const slugs = listDecks(rows, { search: "", situation: "com-aviso", sort: "nome" }).map(({ deck }) => deck.slug);
    expect(slugs).toEqual(["gholdengo", "mega-gardevoir"]);
  });
});

describe("edição", () => {
  it("altera, inclui e remove quantidades", () => {
    const cards = [{ cardId: "a", quantity: 2 }];
    expect(setQuantity(cards, "a", 3)).toEqual([{ cardId: "a", quantity: 3 }]);
    expect(setQuantity(cards, "b", 1)).toHaveLength(2);
    expect(setQuantity(cards, "a", 0)).toEqual([]);
  });
  it("gera endereço único e não toma o lugar das páginas", () => {
    expect(uniqueSlug("Água & Fogo", [])).toBe("agua-fogo");
    expect(uniqueSlug("Novo", [])).toBe("novo-2");
    expect(uniqueSlug("!!!", ["deck", "deck-2"])).toBe("deck-3");
  });
});

describe("leitura de lista", () => {
  it("aceita só quando sigla, número e nome batem", () => {
    expect(only("4 Dreepy TWM 128")).toMatchObject({ quantity: 4, status: "accepted", cardId: "sv06-128" });
    expect(only("1 Budew PRE 4")).toMatchObject({ status: "accepted", cardId: "sv08.5-004" });
    expect(only("4 Determinação da Lílian MEG 119")).toMatchObject({ status: "accepted", cardId: "me01-119" });
    expect(only("4 Lillie’s Determination MEG 119")).toMatchObject({ status: "accepted", cardId: "me01-119" });
  });
  it.each(["7 Basic {P} Energy MEE 5", "7 Basic Psychic Energy", "7 Psychic Energy SVE 5", "7 Energia Psíquica"])("reconhece %s", (text) => {
    expect(only(text)).toMatchObject({ quantity: 7, status: "accepted", cardId: "mee-005" });
  });
  it("nome divergente pede escolha, com as duas possibilidades", () => {
    expect(only("3 Dragapult ex TWM 128")).toMatchObject({ status: "choose", cardId: null, options: ["sv06-130", "sv06-128"] });
  });
  it("impressão antiga oferece as válidas sem escolher", () => {
    expect(only("3 Boss's Orders PAL 172")).toMatchObject({ status: "choose", cardId: null, options: ["me01-114", "me02.5-183", "me02.5-256"] });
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
    expect(buildImport(lines, { 3: "me01-114" }).cards).toContainEqual({ cardId: "me01-114", quantity: 3 });
    expect(buildImport(lines, { 3: "sv06-130" }).pendingLines).toHaveLength(2); // opção que não foi oferecida
  });
});
