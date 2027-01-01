import type { Card } from "@/modules/catalog/domain/card";
import { energyKey } from "@/modules/catalog/domain/basic-energy";
import {
  isIgnoredLine,
  isNamed,
  printKey,
  SET_CODE,
  textLines,
  type ImportedLine,
  type ListIndex,
} from "@/modules/decks/domain/import-list";
import { normalizeText } from "@/shared/text";

const QUANTITY = /^(\d{1,3})x?\s+(.+)$/i;
/** "TWM 128" ou "Dreepy TWM 128": o nome é opcional. */
const PRINT = new RegExp(String.raw`^(?:(.+?)\s+)?(${SET_CODE})\s+([A-Z]*\d+[A-Z]?)(?:\s+PH)?$`, "i");
/** As poucas cartas numeradas por letra só valem em maiúsculas: "Professor n" não é uma delas. */
const LETTER_PRINT = new RegExp(String.raw`^(?:(.+?)\s+)?(${SET_CODE})\s+([A-Z])$`);

/**
 * Lê cartas que a pessoa tem na mão. Ao contrário da lista de um deck, a impressão importa:
 * sem achar exatamente a que foi escrita, pergunta em vez de usar outra que vale o mesmo no jogo.
 */
export const readStockList = (list: string, index: ListIndex): ImportedLine[] =>
  textLines(list)
    .filter(({ text }) => !isIgnoredLine(text))
    .map(({ line, raw, text }) => ({ line, raw, ...readStockLine(text, index) }));

function readStockLine(text: string, index: ListIndex): Omit<ImportedLine, "line" | "raw"> {
  const [, amount, rest = text] = QUANTITY.exec(text) ?? [];
  const quantity = amount === undefined ? 1 : Number(amount);
  if (quantity === 0)
    return {
      quantity: 0,
      status: "unread",
      cardId: null,
      reason: "A quantidade não pode ser zero.",
      options: [],
      nameMatches: false,
    };

  const [, name, code = "", number = ""] = PRINT.exec(rest) ?? LETTER_PRINT.exec(rest) ?? [];
  const printed = index.byPrint.get(printKey(code.toUpperCase(), number));
  if (printed && (!name || isNamed(printed, name) || index.energies.get(energyKey(name))?.includes(printed))) {
    return { quantity, status: "accepted", cardId: printed.id, reason: null, options: [], nameMatches: true };
  }

  const named = cardsNamed(name ?? rest, index);
  if (printed) {
    const reason = `O nome não bate: ${printed.setCode} ${printed.number} é ${printed.name}.`;
    return {
      quantity,
      status: "choose",
      cardId: null,
      reason,
      options: [...new Set([printed, ...named])].map((card) => card.id),
      nameMatches: false,
    };
  }
  if (named.length === 0) {
    return {
      quantity,
      status: "not-found",
      cardId: null,
      reason: "Não achei esta carta. Confira a sigla e o número no rodapé dela, como TWM 128.",
      options: [],
      nameMatches: false,
    };
  }
  return {
    quantity,
    status: "choose",
    cardId: null,
    reason: "Escolha a versão que você tem.",
    options: named.map((card) => card.id),
    nameMatches: true,
  };
}

const cardsNamed = (name: string, index: ListIndex): readonly Card[] =>
  index.byName.get(normalizeText(name)) ?? index.energies.get(energyKey(name)) ?? [];
