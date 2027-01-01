import { energyKey } from "@/modules/catalog/domain/basic-energy";
import { isInRotation, type Card } from "@/modules/catalog/domain/card";
import { normalizeText } from "@/shared/text";
import { DECK_SIZE, type DeckList } from "./deck";

export type ImportedLine = {
  /** Número da linha no texto original. */
  line: number;
  raw: string;
  quantity: number;
  status: "accepted" | "choose" | "not-found" | "unread";
  cardId: string | null;
  reason: string | null;
  /** Impressões possíveis; a pessoa escolhe. Em linha aceita, são as outras opções de uma impressão que foi trocada. */
  options: string[];
  /** As opções têm o nome escrito na linha: a dúvida é só qual impressão. */
  nameMatches: boolean;
};

const HEADING = /^(pok[eé]mon|trainers?|treinador(es)?|energy|energias?)\b[^a-z]*$/i;
const TOTAL = /^total( de cartas| cards)?\s*:?\s*(\d+)$/i;
/** Títulos de categoria e o total: fazem parte da lista, mas não são cartas. */
export const isIgnoredLine = (line: string) => HEADING.test(line) || TOTAL.test(line);
/** Siglas que o Pokémon TCG Live usa no lugar da impressa na carta. */
export const LIVE_CODES: Readonly<Record<string, string>> = { "PR-SV": "SVP", "PR-ME": "MEP" };

/** Formato da sigla de uma expansão, para compor expressões. */
export const SET_CODE = String.raw`(?=[\dA-Z-]*[A-Z])[A-Z0-9][A-Z0-9-]{1,7}`;
const LINE = new RegExp(String.raw`^(\d{1,2})x?\s+(.+?)(?:\s+(${SET_CODE})\s+([A-Z]*\d+[a-z]?|[A-Z]))?(?:\s+PH)?$`);

const QUANTITY = /^(\d{1,2})x?\s/;
/** Quantas cartas uma linha representa, mesmo sem ser entendida. Sem quantidade escrita, uma. */
export const lineQuantity = (line: string) => Math.max(1, Number(QUANTITY.exec(line)?.[1] ?? 1));

/** Linhas com texto. Espaços seguidos viram um só em `text`: milhares deles travariam as expressões acima. */
export const textLines = (list: string) =>
  list.split(/\r?\n/).flatMap((original, position) => {
    const raw = original.trim();
    return raw ? [{ line: position + 1, raw, text: raw.replace(/\s+/g, " ") }] : [];
  });

export const isNamed = (card: Card, name: string) =>
  [card.name, card.nameEn].some((option) => normalizeText(option) === normalizeText(name));
export const printKey = (code: string, number: string) =>
  `${LIVE_CODES[code] ?? code} ${number.replace(/^0+/, "").toLowerCase()}`;

/** Catálogo organizado para a leitura: a lista é relida a cada tecla, e são milhares de cartas. */
export type ListIndex = {
  byName: ReadonlyMap<string, readonly Card[]>;
  byPrint: ReadonlyMap<string, Card>;
  energies: ReadonlyMap<string, readonly Card[]>;
};

export function buildListIndex(cards: readonly Card[]): ListIndex {
  const byName = new Map<string, Card[]>();
  const energies = new Map<string, Card[]>();
  const add = (group: Map<string, Card[]>, key: string, card: Card) => {
    const found = group.get(key);
    if (found) found.push(card);
    else group.set(key, [card]);
  };
  for (const card of cards) {
    for (const name of new Set([card.name, card.nameEn].map(normalizeText))) add(byName, name, card);
    if (card.basicEnergy) for (const key of new Set([card.name, card.nameEn].map(energyKey))) add(energies, key, card);
  }
  return { byName, energies, byPrint: new Map(cards.map((card) => [printKey(card.setCode, card.number), card])) };
}

/** `loose`: cartas avulsas, e não um deck. Linha sem quantidade vale uma carta, e não se esperam 60. */
export function readDeckList(text: string, index: ListIndex, marks: readonly string[], { loose = false } = {}) {
  const lines: ImportedLine[] = [];
  let declaredTotal: number | null = null;

  for (const { line, raw, text: written } of textLines(text)) {
    const total = TOTAL.exec(written);
    if (total) declaredTotal = Number(total[2]);
    if (isIgnoredLine(written)) continue;
    lines.push({ line, raw, ...readLine(loose && !QUANTITY.test(written) ? `1 ${written}` : written, index, marks) });
  }

  const size = lines.reduce((sum, line) => sum + line.quantity, 0);
  return { lines, size, declaredTotal, sizeMatches: size === (declaredTotal ?? (loose ? size : DECK_SIZE)) };
}

type Reading = Omit<ImportedLine, "line" | "raw">;

function readLine(raw: string, index: ListIndex, marks: readonly string[]): Reading {
  const parts = LINE.exec(raw);
  const quantity = Number(parts?.[1] ?? 0);
  if (!parts || quantity === 0 || quantity > DECK_SIZE) {
    return {
      quantity: 0,
      status: "unread",
      cardId: null,
      reason: "Não entendi esta linha.",
      options: [],
      nameMatches: false,
    };
  }
  const [, , name = "", setCode, number] = parts;

  const printed = setCode && number ? index.byPrint.get(printKey(setCode, number)) : undefined;

  // Toda impressão de uma energia básica vale o mesmo no jogo: sem a pedida, serve a mais nova.
  const energies = index.energies.get(energyKey(name));
  if (energies) {
    const energy = printed && energies.includes(printed) ? printed : energies[0]!;
    return { quantity, status: "accepted", cardId: energy.id, reason: null, options: [], nameMatches: true };
  }

  const candidates = (index.byName.get(normalizeText(name)) ?? []).filter((card) => isInRotation(card, marks));
  const playable = candidates.map((card) => card.id);

  /** Sem a impressão pedida: quando todas as opções são a mesma carta, entra a versão simples; homônimas ficam para a pessoa. */
  const offer = (reason: string): Reading => {
    const [simpleId, ...others] = new Set(candidates.map((card) => card.simpleId));
    const simple = others.length === 0 ? candidates.find((card) => card.id === simpleId) : undefined;
    return simple
      ? {
          quantity,
          status: "accepted",
          cardId: simple.id,
          reason: `Sem a impressão pedida, usei ${simple.setCode} ${simple.number}, a mesma carta.`,
          options: playable,
          nameMatches: true,
        }
      : { quantity, status: "choose", cardId: null, reason, options: playable, nameMatches: true };
  };

  if (printed && isNamed(printed, name)) {
    if (isInRotation(printed, marks))
      return { quantity, status: "accepted", cardId: printed.id, reason: null, options: [], nameMatches: true };
    return playable.length > 0
      ? offer("Esta impressão saiu da rotação. Escolha uma válida.")
      : {
          quantity,
          status: "not-found",
          cardId: null,
          reason: "Saiu da rotação e não tem versão válida.",
          options: [],
          nameMatches: true,
        };
  }
  if (printed) {
    const options = isInRotation(printed, marks) ? [...new Set([...playable, printed.id])] : playable;
    const reason = `O nome não bate: ${setCode} ${number} é ${printed.name}.`;
    return {
      quantity,
      status: options.length > 0 ? "choose" : "not-found",
      cardId: null,
      reason,
      options,
      nameMatches: false,
    };
  }
  return playable.length > 0
    ? offer("Não achei esta impressão. Escolha uma da mesma carta.")
    : { quantity, status: "not-found", cardId: null, reason: "Não achei esta carta.", options: [], nameMatches: false };
}

/** Linha da lista com a carta definida, ou sem ela enquanto está pendente. É assim que a venda é gravada. */
export type ListLine = {
  raw: string;
  quantity: number;
  cardId: string | null;
  /** A pessoa escolheu a impressão, em vez de a linha conferir sozinha. */
  chosen: boolean;
};

/** `choices` é indexado pelo texto da linha, que continua valendo se outras linhas entrarem ou saírem. */
export function resolveLines(lines: readonly ImportedLine[], choices: Readonly<Record<string, string>>): ListLine[] {
  return lines.map(({ raw, quantity, cardId, options }) => {
    const choice = Object.hasOwn(choices, raw) ? choices[raw] : undefined;
    const valid = choice !== undefined && options.includes(choice);
    return { raw, quantity, cardId: valid ? choice : cardId, chosen: valid };
  });
}

/** Junta as linhas definidas e devolve as que continuam pendentes, sem descartar nenhuma. */
export function groupLines(lines: readonly ListLine[]) {
  const quantities = new Map<string, number>();
  const pendingLines: string[] = [];
  for (const { raw, quantity, cardId } of lines) {
    if (cardId) quantities.set(cardId, (quantities.get(cardId) ?? 0) + quantity);
    else pendingLines.push(raw);
  }
  return { cards: [...quantities].map(([cardId, quantity]) => ({ cardId, quantity })), pendingLines };
}

export const buildImport = (lines: readonly ImportedLine[], choices: Readonly<Record<string, string>>) =>
  groupLines(resolveLines(lines, choices));

/** Refaz a lista de uma venda gravada. */
export const toDeckList = (text: string, lines: readonly ListLine[]): DeckList => ({
  text,
  choices: Object.fromEntries(lines.flatMap(({ raw, cardId, chosen }) => (chosen && cardId ? [[raw, cardId]] : []))),
  ...groupLines(lines),
});
