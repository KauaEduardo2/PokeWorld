import type { Card } from "@/modules/catalog/domain/card";
import { readQuantity } from "@/modules/stock/domain/stock";
import { parseReais } from "@/shared/money";

export type PurchasedCard = { cardId: string; quantity: number; unitCostCents: number };

/** Uma compra registrada, com as cartas como estão no catálogo. */
export type Purchase = {
  number: number;
  /** Data e hora em ISO. */
  createdAt: string;
  undone: boolean;
  shippingCents: number;
  cards: (PurchasedCard & Pick<Card, "name" | "setCode" | "number">)[];
};
export type PurchasePage = {
  items: Purchase[];
  nextCursor: number | null;
  /** Só a mais recente que ainda vale pode ser desfeita: assim, o custo anterior dela é sempre o certo. */
  undoable: number | null;
};

export const cardsCents = (cards: readonly Pick<PurchasedCard, "quantity" | "unitCostCents">[]) =>
  cards.reduce((sum, { quantity, unitCostCents }) => sum + quantity * unitCostCents, 0);
export const countCopies = (cards: readonly { quantity: number }[]) => cards.reduce((sum, { quantity }) => sum + quantity, 0);

/** O que a pessoa digitou em uma carta marcada como comprada, ainda como texto. */
export type DraftLine = { quantity: string; price: string };
export type Draft = ReadonlyMap<string, DraftLine>;

/** `null` no que falta ou não vale. Valor vazio é pendência, nunca zero. */
export const readLine = ({ quantity, price }: DraftLine) => ({ quantity: readQuantity(quantity) || null, unitCostCents: parseReais(price) });

/** Quantidade e valor, ou `null` se um dos dois ainda não vale. */
export function completeLine(line: DraftLine) {
  const { quantity, unitCostCents } = readLine(line);
  return quantity === null || unitCostCents === null ? null : { quantity, unitCostCents };
}

/** Resumo das marcadas. `pending` conta as que ainda não têm quantidade e valor válidos. */
export function draftSummary(draft: Draft) {
  const lines = [...draft.values()];
  const read = lines.map(readLine).map(({ quantity, unitCostCents }) => ({ quantity: quantity ?? 0, unitCostCents: unitCostCents ?? 0 }));
  return { copies: countCopies(read), cents: cardsCents(read), pending: lines.filter((line) => completeLine(line) === null).length };
}

/** As cartas a registrar, ou `null` se alguma ainda está incompleta. */
export function draftCards(draft: Draft): PurchasedCard[] | null {
  const cards = [...draft].flatMap(([cardId, line]) => {
    const complete = completeLine(line);
    return complete ? [{ cardId, ...complete }] : [];
  });
  return cards.length === draft.size ? cards : null;
}
