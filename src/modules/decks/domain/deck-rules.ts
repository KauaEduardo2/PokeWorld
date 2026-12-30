import type { Card } from "@/modules/catalog/domain/card";
import { ACE_SPEC_LIMIT, COPY_LIMIT, DECK_SIZE, type DeckSummary } from "./deck";

export type AddBlock = "copies" | "ace-spec" | "size";

/** Por que não cabe mais uma cópia desta carta. O total acima de 60 não barra: a pessoa pode trocar cartas depois. */
export function addBlock(summary: DeckSummary, card: Card, quantity: number): AddBlock | null {
  if (card.basicEnergy) return quantity >= DECK_SIZE ? "size" : null;
  if (card.aceSpec && summary.aceSpecs >= ACE_SPEC_LIMIT) return "ace-spec";
  return (summary.copies.get(card.nameEn) ?? 0) >= COPY_LIMIT ? "copies" : null;
}
