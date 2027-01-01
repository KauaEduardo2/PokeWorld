"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useEffect, useMemo, useRef, useState } from "react";
import { announceEarned } from "./announce";
import { withCost, type Card, type OwnCost } from "@/modules/catalog/domain/card";
import { setCardCostAction } from "@/modules/catalog/server/actions";
import { buildCoverIndex } from "@/modules/decks/domain/cover";
import { summarizeDeck, type DeckList } from "@/modules/decks/domain/deck";
import { buildListIndex } from "@/modules/decks/domain/import-list";
import {
  bestSellers,
  isOlder,
  isOpen,
  saleFigures,
  type OlderCounts,
  type Sale,
  type SaleDetail,
} from "@/modules/sales/domain/sale";
import { neededCopies } from "@/modules/stock/domain/stock";
import { monthRange } from "@/shared/date";
import type { ActionResult } from "@/shared/errors";
import { fromTable, type Table } from "@/shared/table";

/** O que o servidor carrega ao abrir o sistema. */
export type WorkspaceData = {
  /** Milhares de cartas: em tabela, chegam com metade do tamanho. */
  cards: Table<Card>;
  marks: string[];
  /** Encomendas abertas e vendas encerradas nos meses recentes. */
  sales: Sale[];
  /** As encerradas antes disso, que só Vendas carrega, e quando precisa. */
  older: OlderCounts;
  today: string;
  /** Hora do servidor antes da leitura: o que foi gravado aqui depois dela ainda não está nos dados. */
  loadedAt: number;
};

/** Sem resposta do servidor, a tela continua como estava e a pessoa pode repetir. */
export async function send<Value>(action: Promise<ActionResult<Value>>): Promise<ActionResult<Value>> {
  try {
    const result = await action;
    if (result.ok && result.earned) announceEarned();
    return result;
  } catch (error) {
    console.error(error);
    return { ok: false, error: "Sem resposta do servidor. Confira se o sistema está rodando e tente de novo." };
  }
}

const REFRESH_AFTER_MS = 10_000;

/** Ao voltar para a janela, busca o que mudou em outra aba, em outro aparelho ou com a virada do dia. */
function useRefreshOnReturn() {
  const router = useRouter();
  const pathname = usePathname();
  const refreshedAt = useRef(0);

  useEffect(() => {
    refreshedAt.current ||= Date.now();
    // No formulário não: com a sessão vencida, recarregar levaria à entrada e perderia o que foi digitado.
    if (/\/(nova|editar)$/.test(pathname)) return;
    function refresh() {
      if (document.visibilityState !== "visible" || Date.now() - refreshedAt.current < REFRESH_AFTER_MS) return;
      refreshedAt.current = Date.now();
      router.refresh();
    }
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, pathname]);
}

type SavedCost = { costCents: number | null; savedAt: number };

function useWorkspaceState({ cards: cardTable, marks, sales: loadedSales, older, today, loadedAt }: WorkspaceData) {
  useRefreshOnReturn();
  const router = useRouter();
  const loadedCards = useMemo(() => fromTable(cardTable), [cardTable]);
  // Não dependem do custo: refazer a cada custo digitado seria desperdício.
  const listIndex = useMemo(() => buildListIndex(loadedCards), [loadedCards]);
  const coverIndex = useMemo(() => buildCoverIndex(loadedCards), [loadedCards]);
  /** Gravado aqui. Vale por cima do que foi carregado até que uma leitura mais nova chegue. */
  const [savedCosts, setSavedCosts] = useState<ReadonlyMap<string, SavedCost>>(new Map());
  const [details, setDetails] = useState<ReadonlyMap<number, SaleDetail>>(new Map());

  return useMemo(() => {
    const cards = loadedCards.map((card) => {
      const saved = savedCosts.get(card.id);
      return saved && saved.savedAt >= loadedAt ? withCost(card, saved.costCents) : card;
    });
    const loadedVersions = new Map(loadedSales.map((sale) => [sale.id, sale.version]));
    const toListed = (sale: SaleDetail): Sale => ({ ...sale, list: sale.soldCards ? null : sale.list });
    /** A venda como foi gravada aqui, se for mais nova do que a carregada. */
    const current = (sale: Sale) => {
      const saved = details.get(sale.id);
      return saved && saved.version > sale.version ? toListed(saved) : sale;
    };
    const created = [...details.values()]
      .map(toListed)
      .filter((sale) => !loadedVersions.has(sale.id) && !isOlder(sale, today));
    const sales: Sale[] = [...loadedSales.map(current), ...created];
    const cardIndex = new Map(cards.map((card) => [card.id, card]));
    const openSales = sales.filter(isOpen);
    const knows = (sale: SaleDetail) => sale.list.cards.every((card) => cardIndex.has(card.cardId));
    const linesOf = (sale: Sale) => sale.list?.cards ?? [];
    const needed = neededCopies(openSales.map(linesOf));
    /** Mostra custos que o servidor acabou de gravar. */
    const keepCosts = (costs: readonly OwnCost[], savedAt: number) =>
      setSavedCosts(
        (current) =>
          new Map([...current, ...costs.map(({ cardId, costCents }) => [cardId, { costCents, savedAt }] as const)]),
      );

    return {
      cards,
      cardIndex,
      sales,
      older,
      /** As antigas que Vendas carregou, já com o que foi gravado aqui. */
      currentOf: (loaded: readonly Sale[]) => loaded.map(current),
      loadedAt,
      listIndex,
      coverIndex,
      marks,
      today,
      summaryOf: (list: Pick<DeckList, "cards" | "pendingLines">) => summarizeDeck(list, cardIndex, marks),
      figuresOf: (sale: Pick<Sale, "list" | "soldCostCents" | "priceCents">) => saleFigures(sale, cardIndex, marks),
      bestOfMonth: bestSellers(sales, monthRange(today.slice(0, 7))[0]),
      /** Cartas das encomendas abertas. */
      neededCards: new Set(needed.keys()),
      /** Quantas cópias de cada carta as encomendas abertas pedem. */
      neededCopies: needed,
      /** Encomendas abertas que levam a carta. */
      openSalesWith: (cardId: string) =>
        openSales.flatMap((sale) => {
          const line = linesOf(sale).find((card) => card.cardId === cardId);
          return line ? [{ sale, quantity: line.quantity }] : [];
        }),

      /** Grava o custo e só então o mostra. Devolve o motivo quando não consegue. */
      async setCardCost(cardId: string, costCents: number | null): Promise<string | null> {
        const result = await send(setCardCostAction(cardId, costCents));
        if (!result.ok) return result.error;
        keepCosts([{ cardId, costCents }], result.value);
        return null;
      },
      keepCosts,
      /** A página pode ter sido carregada antes da última gravação feita aqui: vale a versão mais nova. */
      latest(loaded: SaleDetail) {
        const kept = details.get(loaded.id);
        return kept && kept.version > loaded.version ? kept : loaded;
      },
      /** Leva às listas e ao painel uma venda que o servidor acabou de gravar. */
      keepSale(saved: SaleDetail) {
        // Com carta que esta tela não conhece, espera a página da venda recarregar o catálogo.
        if (knows(saved)) setDetails((current) => new Map(current).set(saved.id, saved));
        // A antiga não está na lista carregada: só o servidor acerta as contagens dela.
        if (isOlder(saved, today)) router.refresh();
      },
      knows,
    };
  }, [loadedCards, loadedSales, loadedAt, savedCosts, details, listIndex, coverIndex, marks, today, older, router]);
}

const WorkspaceContext = createContext<ReturnType<typeof useWorkspaceState> | null>(null);

/** Cartas, custos e vendas do negócio. O servidor é a fonte de verdade; aqui fica o que ele carregou ou confirmou. */
export function WorkspaceProvider({ data, children }: { data: WorkspaceData; children: React.ReactNode }) {
  return <WorkspaceContext value={useWorkspaceState(data)}>{children}</WorkspaceContext>;
}

export function useWorkspace() {
  const store = use(WorkspaceContext);
  if (!store) throw new Error("useWorkspace precisa estar dentro de WorkspaceProvider.");
  return store;
}
