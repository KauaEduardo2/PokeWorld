import { describe, expect, it } from "vitest";
import { exampleCards, exampleMarks } from "@tests/support/example/data";
import { buildListIndex, groupLines, readDeckList, resolveLines, toDeckList } from "./import-list";
import { swapPrint } from "./swap-print";

const cardOf = (id: string) => exampleCards.find((card) => card.id === id)!;
const boss = cardOf("me01-114");
const other = cardOf("me02.5-183");
const index = buildListIndex(exampleCards);
const read = (text: string, choices = {}) => resolveLines(readDeckList(text, index, exampleMarks).lines, choices);

describe("troca de versão na lista", () => {
  it("divide a linha, mantém o resto do texto e relê igual", () => {
    const text = "Trainer: 7\r\n3x Boss's Orders MEG 114\n4 Ultra Ball MEG 131\n\nTotal Cards: 7";
    const swapped = swapPrint(text, read(text), boss, other, 2);
    expect(swapped.text).toBe(
      "Trainer: 7\n1 Boss's Orders MEG 114\n2 Boss's Orders ASC 183\n4 Ultra Ball MEG 131\n\nTotal Cards: 7",
    );
    expect(groupLines(swapped.lines).cards).toEqual([
      { cardId: boss.id, quantity: 1 },
      { cardId: other.id, quantity: 2 },
      { cardId: "me01-131", quantity: 4 },
    ]);
    expect(read(swapped.text)).toEqual(swapped.lines);
  });
  it("troca a linha inteira e passa para a linha seguinte da mesma carta", () => {
    const text = "2 Boss's Orders MEG 114\n1 Ultra Ball MEG 131\n2 Boss's Orders MEG 114";
    expect(swapPrint(text, read(text), boss, other, 3).text).toBe(
      "2 Boss's Orders ASC 183\n1 Ultra Ball MEG 131\n1 Boss's Orders MEG 114\n1 Boss's Orders ASC 183",
    );
  });
  it("não mexe em linha pendente nem na versão que a pessoa escolheu nas outras", () => {
    const text = "carta estranha\n3 Boss's Orders MEG 114";
    const { lines } = swapPrint(text, read(text), boss, other, 1);
    expect(lines[0]).toEqual({ raw: "carta estranha", quantity: 0, cardId: null, chosen: false });
  });
  it("a linha que sobra aponta a impressão exata: com o texto de outra linha, a próxima edição trocaria a carta sem avisar", () => {
    const text = "1 Boss's Orders\n3 Boss's Orders";
    const lines = read(text, { "1 Boss's Orders": other.id, "3 Boss's Orders": boss.id });
    const swapped = swapPrint(text, lines, boss, other, 2);
    const list = toDeckList(swapped.text, swapped.lines);
    expect(list.cards).toEqual([
      { cardId: other.id, quantity: 3 },
      { cardId: boss.id, quantity: 1 },
    ]);
    expect(groupLines(read(list.text, list.choices)).cards).toEqual(list.cards);
  });
  it("recusa trocar mais do que a lista tem", () => {
    const text = "1 Boss's Orders MEG 114";
    expect(() => swapPrint(text, read(text), boss, other, 2)).toThrow(/tantas cópias/);
  });
});
