import { countCopies } from "@/modules/decks/domain/deck";
import type { CardDemand } from "@/modules/stock/domain/stock";
import { copiesInDeck, listedCopies, usesByCard, type PickIndex, type SalePick } from "./picking";
import type { CardUse, Sale } from "./sale";

/** Um deck que segura a carta. `picked` são as cópias que já estão nele. */
export type DeckUse = CardUse & { picked: number };
export type DeckDemand = CardDemand & { decks: DeckUse[]; quotes: CardUse[] };

/** Carta que nenhuma encomenda aberta pede. */
export const noDemand: DeckDemand = { reserved: 0, packed: 0, quoted: 0, decks: [], quotes: [] };

/** Quem fica sem quando falta carta: os decks que ainda esperam cópias ou, com todos completos, qualquer um deles. */
export function shortDecks({ decks }: DeckDemand) {
  const waiting = decks.filter(({ quantity, picked }) => picked < quantity);
  return waiting.length > 0 ? waiting : decks;
}

/** O que a lista pede ou, se for mais, o que já foi separado: a sobra de uma lista que mudou só fica livre ao sair do deck. */
const heldCopies = (listed: PickIndex, packed: PickIndex): PickIndex =>
  new Map(
    [...listed, ...packed].map(([cardId]) => [cardId, Math.max(listed.get(cardId) ?? 0, packed.get(cardId) ?? 0)]),
  );

/**
 * O que as encomendas querem de cada carta. Em montagem o deck segura a lista inteira, separada ou não: vender o que falta
 * separar o desfalcaria. A tela de montagem responde outra pergunta, e lá só o que já foi separado deixa de estar livre.
 */
export function cardDemands(sales: readonly Sale[], picks: readonly SalePick[]): ReadonlyMap<string, DeckDemand> {
  const decks = sales.filter(({ status }) => status === "assembling" || status === "done");
  const packed = new Map(decks.map((sale) => [sale.id, copiesInDeck(sale, picks)]));
  const held = usesByCard(decks, (sale) => heldCopies(listedCopies(sale), packed.get(sale.id)!));
  const quoted = usesByCard(
    sales.filter(({ status }) => status === "quote"),
    listedCopies,
  );
  return new Map(
    [...held, ...quoted].map(([cardId]) => {
      const uses = (held.get(cardId) ?? []).map((use) => ({
        ...use,
        picked: packed.get(use.sale.id)!.get(cardId) ?? 0,
      }));
      const quotes = quoted.get(cardId) ?? [];
      return [
        cardId,
        {
          reserved: countCopies(uses),
          packed: uses.reduce((sum, { picked }) => sum + picked, 0),
          quoted: countCopies(quotes),
          decks: uses,
          quotes,
        },
      ];
    }),
  );
}
