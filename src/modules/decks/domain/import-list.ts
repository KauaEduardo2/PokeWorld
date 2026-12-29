import { isInRotation, type Card } from "@/modules/catalog/domain/card";
import { normalizeText } from "@/shared/text";
import { DECK_SIZE } from "./deck";

export type ImportedLine = {
  /** Número da linha no texto original. */
  line: number;
  raw: string;
  quantity: number;
  status: "accepted" | "choose" | "not-found" | "unread";
  cardId: string | null;
  reason: string | null;
  /** Impressões possíveis; a pessoa escolhe, o sistema nunca. */
  options: string[];
};

const HEADING = /^(pok[eé]mon|trainers?|treinador(es)?|energy|energias?)\b[^a-z]*$/i;
const TOTAL = /^total( de cartas| cards)?\s*:?\s*(\d+)$/i;
const ENERGY_CODES: Record<string, string> = {
  g: "grass", r: "fire", w: "water", l: "lightning", p: "psychic", f: "fighting", d: "darkness", m: "metal",
};

const sameNumber = (a: string, b: string) => a.replace(/^0+/, "").toLowerCase() === b.replace(/^0+/, "").toLowerCase();
const isNamed = (card: Card, name: string) => [card.name, card.nameEn].some((option) => normalizeText(option) === normalizeText(name));

/** "Basic {R} Energy", "Basic Fire Energy" e "Fire Energy" são a mesma energia. */
function findBasicEnergy(name: string, cards: readonly Card[]) {
  const plain = normalizeText(name)
    .replace(/\{(\w)\}/, (_, code: string) => ENERGY_CODES[code] ?? code)
    .replace(/^basic /, "");
  return cards.find((card) => card.basicEnergy && isNamed(card, plain));
}

export function readDeckList(text: string, cards: readonly Card[], marks: readonly string[]) {
  const lines: ImportedLine[] = [];
  let declaredTotal: number | null = null;

  text.split(/\r?\n/).forEach((original, position) => {
    const raw = original.trim();
    if (!raw || HEADING.test(raw)) return;
    const total = TOTAL.exec(raw);
    if (total) {
      declaredTotal = Number(total[2]);
      return;
    }
    lines.push({ line: position + 1, raw, ...readLine(raw, cards, marks) });
  });

  const size = lines.reduce((sum, line) => sum + line.quantity, 0);
  return { lines, size, declaredTotal, sizeMatches: size === (declaredTotal ?? DECK_SIZE) };
}

type Reading = Omit<ImportedLine, "line" | "raw">;

function readLine(raw: string, cards: readonly Card[], marks: readonly string[]): Reading {
  const parts = /^(\d{1,2})x?\s+(.+?)(?:\s+([A-Z][A-Z0-9-]{1,7})\s+([A-Z]*\d+[a-z]?))?(?:\s+PH)?$/.exec(raw);
  const quantity = Number(parts?.[1] ?? 0);
  if (!parts || quantity === 0 || quantity > DECK_SIZE) {
    return { quantity: 0, status: "unread", cardId: null, reason: "Não entendi esta linha.", options: [] };
  }
  const [, , name = "", setCode, number] = parts;

  const energy = findBasicEnergy(name, cards);
  if (energy) return { quantity, status: "accepted", cardId: energy.id, reason: null, options: [] };

  const playable = cards.filter((card) => isNamed(card, name) && isInRotation(card, marks)).map((card) => card.id);
  const printed = setCode && number ? cards.find((card) => card.setCode === setCode && sameNumber(card.number, number)) : undefined;

  if (printed && isNamed(printed, name)) {
    if (isInRotation(printed, marks)) return { quantity, status: "accepted", cardId: printed.id, reason: null, options: [] };
    return playable.length > 0
      ? { quantity, status: "choose", cardId: null, reason: "Esta impressão saiu da rotação. Escolha uma válida.", options: playable }
      : { quantity, status: "not-found", cardId: null, reason: "Saiu da rotação e não tem versão válida.", options: [] };
  }
  if (printed) {
    const options = isInRotation(printed, marks) ? [...new Set([...playable, printed.id])] : playable;
    const reason = `O nome não bate: ${setCode} ${number} é ${printed.name}.`;
    return { quantity, status: options.length > 0 ? "choose" : "not-found", cardId: null, reason, options };
  }
  return playable.length > 0
    ? { quantity, status: "choose", cardId: null, reason: "Não achei esta impressão. Escolha uma da mesma carta.", options: playable }
    : { quantity, status: "not-found", cardId: null, reason: "Não achei esta carta.", options: [] };
}

/** Junta as linhas definidas e devolve as que continuam pendentes, sem descartar nenhuma. */
export function buildImport(lines: readonly ImportedLine[], choices: Readonly<Record<number, string>>) {
  const quantities = new Map<string, number>();
  const pendingLines: string[] = [];
  for (const line of lines) {
    const choice = choices[line.line];
    const cardId = line.cardId ?? (choice && line.options.includes(choice) ? choice : null);
    if (cardId) quantities.set(cardId, (quantities.get(cardId) ?? 0) + line.quantity);
    else pendingLines.push(line.raw);
  }
  return { cards: [...quantities].map(([cardId, quantity]) => ({ cardId, quantity })), pendingLines };
}
