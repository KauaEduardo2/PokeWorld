"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/modules/workspace/store";
import { formatCents } from "@/shared/money";
import { ResultCount, SearchField, SelectField } from "@/shared/ui/filters";
import { EmptyState, Figures, pageClass } from "@/shared/ui/page";
import { ShowMore } from "@/shared/ui/show-more";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { useFocusAfter } from "@/shared/ui/use-focus-after";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import {
  averageTicket,
  filterSales,
  isListed,
  isOpen,
  needsOlder,
  netProfit,
  periodLabels,
  periodRange,
  periodTotals,
  statusLabels,
  type Period,
  type Sale,
} from "../domain/sale";
import { CancelSaleDialog } from "./cancel-sale-dialog";
import { SalesRoute } from "./sales-route";
import { SalesTable } from "./sales-table";
import { useOlderSales } from "./use-older-sales";

const keys = ["busca", "periodo", "situacao"] as const;

export function SalesView() {
  const { sales: recent, older, today, cardIndex, knows } = useWorkspace();
  const { values, set, clear, active, query, resetCount } = useUrlFilters(keys);
  // O endereço é digitável: só vale o que é opção de verdade, não qualquer propriedade do objeto.
  const period: Period = Object.hasOwn(periodLabels, values.periodo) ? (values.periodo as Period) : "este-mes";
  const status = Object.hasOwn(statusLabels, values.situacao) ? values.situacao : "";
  const filter = { search: values.busca, period, status };
  const past = useOlderSales(needsOlder(filter));
  const sales = past.sales.length > 0 ? [...past.sales, ...recent] : recent;
  const found = filterSales(sales, filter, today);
  // Os números resumem a lista mostrada; só as encomendas abertas ignoram o período.
  const complete = !past.loading && !past.error;
  const totals = periodTotals(found, ...periodRange(period, today));
  const ticket = averageTicket(totals);
  const openCount = filterSales(sales, { ...filter, period: "tudo" }, today).filter(isOpen).length;
  // A rota ignora a situação escolhida: cada parada mostra quantas vendas clicar nela lista.
  const onRoute = filterSales(sales, { ...filter, status: "" }, today);
  // O clima é o do deck da venda mais recente da lista.
  const tone = toneOf(cardIndex.get(found[0]?.coverCardId ?? ""));
  const results = useRef<HTMLDivElement>(null);
  const [cancelling, setCancelling] = useState<Sale | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const focusAfter = useFocusAfter();
  const failureMessage = useRef<HTMLParagraphElement>(null);
  // O aviso fica acima da lista: o foco o traz para a tela de quem cancelou lá embaixo.
  useEffect(() => {
    if (failure) failureMessage.current?.focus();
  }, [failure]);

  /** O botão usado some junto com a lista vazia; os resultados são um lugar estável para o foco. */
  function recover(change: () => void) {
    change();
    focusAfter(() => results.current?.focus());
  }

  return (
    <section className={pageClass} style={toneStyle(tone)}>
      <SalesRoute sales={onRoute} cardIndex={cardIndex} status={status} onChoose={(value) => set("situacao", value)} />
      {/* Sem as vendas antigas, os números seriam parciais e pareceriam certos. */}
      {complete && (
        <Figures
          items={[
            ["Total vendido", formatCents(totals.revenueCents)],
            ["Lucro", formatCents(netProfit(totals))],
            ["Vendas entregues", String(totals.salesCount)],
            ["Ticket médio", ticket === null ? "Sem vendas" : formatCents(ticket)],
            ["Encomendas abertas", String(openCount), "de qualquer período"],
          ]}
        />
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        <SearchField
          key={resetCount}
          label="Buscar cliente ou deck"
          defaultValue={values.busca}
          onChange={(value) => set("busca", value)}
        />
        <SelectField
          label="Período"
          value={period}
          onChange={(value) => set("periodo", value === "este-mes" ? "" : value)}
          options={Object.entries(periodLabels)}
        />
        <SelectField
          label="Situação"
          value={status}
          onChange={(value) => set("situacao", value)}
          options={[["", "Ativas"], ...Object.entries(statusLabels)]}
        />
      </div>
      <div className="mt-3 mb-4">
        {complete ? (
          <ResultCount count={found.length} one="venda" many="vendas" onClear={active ? clear : undefined} />
        ) : (
          <p role="status" className="flex min-h-11 items-center text-sm text-ink-soft">
            {past.loading && "Buscando as vendas antigas"}
          </p>
        )}
      </div>
      {failure && (
        <p ref={failureMessage} tabIndex={-1} role="alert" className="panel-danger mb-4">
          {failure}
        </p>
      )}
      <div ref={results} tabIndex={-1} role="group" aria-label="Lista de vendas">
        {past.error ? (
          <div role="alert" className="panel-danger">
            <p>As vendas antigas não carregaram. {past.error}</p>
            <button type="button" className="btn-secondary mt-3" onClick={() => recover(past.retry)}>
              Tentar de novo
            </button>
          </div>
        ) : past.loading ? null : found.length > 0 ? (
          <ShowMore key={query} items={found} step={20}>
            {(visible) => (
              <SalesTable
                sales={visible}
                onCancel={(sale) => {
                  setFailure(null);
                  setCancelling(sale);
                }}
              />
            )}
          </ShowMore>
        ) : (
          <NoSales
            any={sales.length + older.total > 0}
            anyListed={older.active > 0 || sales.some((sale) => isListed(sale))}
            status={status}
            active={active}
            recover={recover}
            set={set}
            clear={clear}
          />
        )}
      </div>
      {cancelling && (
        <CancelSaleDialog
          sale={cancelling}
          onClose={() => setCancelling(null)}
          onFailure={(error) => setFailure(`Venda ${cancelling.id}: ${error}`)}
          onCancelled={(saved) => {
            // Carta que esta aba não conhece: só a página inteira mostra a venda como ficou.
            if (!knows(saved)) window.location.reload();
            // A linha cancelada sai da lista, junto com o botão que tinha o foco.
            else focusAfter(() => results.current?.focus());
          }}
        />
      )}
    </section>
  );
}

type NoSalesProps = {
  any: boolean;
  /** Há venda que não seja cancelada, em qualquer período. */
  anyListed: boolean;
  status: string;
  active: boolean;
  /** Muda os filtros sem perder o foco. */
  recover: (change: () => void) => void;
  set: (key: (typeof keys)[number], value: string) => void;
  clear: () => void;
};

/** Por que a lista está vazia, e a saída. */
function NoSales({ any, anyListed, status, active, recover, set, clear }: NoSalesProps) {
  if (!any) {
    return (
      <EmptyState title="Nenhuma venda ainda">
        <Link href="/vendas/nova" className="btn-secondary">
          Criar a primeira venda
        </Link>
      </EmptyState>
    );
  }
  const [title, label, change] =
    status !== "cancelled" && !anyListed
      ? ["Nenhuma venda ativa", "Ver canceladas", () => set("situacao", "cancelled")]
      : active
        ? ["Nenhuma venda com esses filtros", "Ver as vendas deste mês", clear]
        : ["Nenhuma venda neste mês", "Ver todo o período", () => set("periodo", "tudo")];
  return (
    <EmptyState title={title}>
      <button type="button" className="btn-secondary" onClick={() => recover(change)}>
        {label}
      </button>
    </EmptyState>
  );
}
