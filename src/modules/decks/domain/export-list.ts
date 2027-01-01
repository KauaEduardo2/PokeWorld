import { energyKey } from "@/modules/catalog/domain/basic-energy";
import type { Card, CardCategory } from "@/modules/catalog/domain/card";
import { DECK_SIZE } from "./deck";
import { LIVE_CODES } from "./import-list";

/** Títulos em inglês, como no Pokémon TCG Live: assim a lista serve lá, aqui e em outros sites. */
const headings: Record<CardCategory, string> = { pokemon: "Pokémon", trainer: "Trainer", energy: "Energy" };

const liveCode = new Map(Object.entries(LIVE_CODES).map(([live, printed]) => [printed, live]));
const liveName = (card: Card) =>
  card.basicEnergy ? energyKey(card.nameEn).replace(/\b\w/g, (letter) => letter.toUpperCase()) : card.nameEn;
const liveNumber = (number: string) => number.replace(/^0+/, "");

/** Uma linha da lista, com a impressão da carta. */
export const exportLine = (card: Card, quantity: number) =>
  `${quantity} ${liveName(card)} ${liveCode.get(card.setCode) ?? card.setCode} ${liveNumber(card.number)}`;

/** O importador aceita até 60 cópias por linha; juntar impressões repetidas pode passar disso. */
const split = (quantity: number) =>
  [...Array<number>(Math.floor(quantity / DECK_SIZE)).fill(DECK_SIZE), quantity % DECK_SIZE].filter(Boolean);

/** Lista em texto, no formato que `readDeckList` lê. */
export function exportDeckList(lines: readonly { card: Card; quantity: number }[]) {
  const sections = Object.entries(headings).flatMap(([category, heading]) => {
    const group = lines.filter(({ card }) => card.category === category);
    if (group.length === 0) return [];
    return [
      [
        `${heading}: ${group.length}`,
        ...group.flatMap(({ card, quantity }) => split(quantity).map((copies) => exportLine(card, copies))),
      ].join("\n"),
    ];
  });
  return [...sections, `Total Cards: ${lines.reduce((sum, line) => sum + line.quantity, 0)}`].join("\n\n");
}
