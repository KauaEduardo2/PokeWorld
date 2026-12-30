"use client";

import Link from "next/link";
import { useRef } from "react";
import { useWorkspace } from "@/modules/workspace/store";
import { formatCents } from "@/shared/money";
import { ResultCount, SearchField, SelectField } from "@/shared/ui/filters";
import { EmptyState, Figures, PageHeader, pageClass } from "@/shared/ui/page";
import { ShowMore } from "@/shared/ui/show-more";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import { averageTicket, filterSales, isOpen, netProfit, periodLabels, periodRange, periodTotals, statusFilters, statusLabels, type Period } from "../domain/sale";
import { SalesTable } from "./sales-table";

const keys = ["busca", "periodo", "situacao"] as const;

export function SalesView() {
  const { sales, today } = useWorkspace();
  const { values, set, clear, active, query, resetCount } = useUrlFilters(keys);
  const period: Period = values.periodo in periodLabels ? (values.periodo as Period) : "este-mes";
  const status = statusFilters.find((option) => option === values.situacao) ?? "";
  const filter = { search: values.busca, period, status };
  const found = filterSales(sales, filter, today);
  // Os números resumem a lista mostrada; só as encomendas abertas ignoram o período.
  const totals = periodTotals(found, ...periodRange(period, today));
  const ticket = averageTicket(totals);
  const openCount = filterSales(sales, { ...filter, period: "tudo" }, today).filter(isOpen).length;
  const results = useRef<HTMLDivElement>(null);

  /** O botão usado some junto com a lista vazia; os resultados são um lugar estável para o foco. */
  function recover(change: () => void) {
    change();
    results.current?.focus();
  }

  return (
    <section className={pageClass}>
      <PageHeader title="Vendas">
        <Link href="/vendas/nova" className="btn-primary">
          Nova venda
        </Link>
      </PageHeader>
      <Figures
        items={[
          ["Total vendido", formatCents(totals.revenueCents)],
          ["Lucro", formatCents(netProfit(totals))],
          ["Vendas entregues", String(totals.salesCount)],
          ["Ticket médio", ticket === null ? "Sem vendas" : formatCents(ticket)],
          ["Encomendas abertas", String(openCount), "de qualquer período"],
        ]}
      />
      <div className="mt-9 flex flex-wrap gap-3">
        <SearchField key={resetCount} label="Buscar cliente ou deck" defaultValue={values.busca} onChange={(value) => set("busca", value)} />
        <SelectField label="Período" value={period} onChange={(value) => set("periodo", value === "este-mes" ? "" : value)} options={Object.entries(periodLabels)} />
        <SelectField
          label="Situação"
          value={status}
          onChange={(value) => set("situacao", value)}
          options={[["", "Todas"], ...statusFilters.map((option) => [option, statusLabels[option]] as const)]}
        />
      </div>
      <div className="mt-3 mb-4">
        <ResultCount count={found.length} one="venda" many="vendas" onClear={active ? clear : undefined} />
      </div>
      <div ref={results} tabIndex={-1} role="group" aria-label="Lista de vendas">
        {found.length > 0 ? (
          <ShowMore key={query} items={found} step={20}>
            {(visible) => <SalesTable sales={visible} />}
          </ShowMore>
        ) : sales.length === 0 ? (
          <EmptyState title="Nenhuma venda ainda">
            <Link href="/vendas/nova" className="btn-secondary">
              Criar a primeira venda
            </Link>
          </EmptyState>
        ) : active ? (
          <EmptyState title="Nenhuma venda com esses filtros">
            <button type="button" className="btn-secondary" onClick={() => recover(clear)}>
              Ver as vendas deste mês
            </button>
          </EmptyState>
        ) : (
          <EmptyState title="Nenhuma venda neste mês">
            <button type="button" className="btn-secondary" onClick={() => recover(() => set("periodo", "tudo"))}>
              Ver todo o período
            </button>
          </EmptyState>
        )}
      </div>
    </section>
  );
}
