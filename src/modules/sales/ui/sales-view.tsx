"use client";

import Link from "next/link";
import { useExample } from "@/modules/example/store";
import { formatCents } from "@/shared/money";
import { ResultCount, SearchField, SelectField } from "@/shared/ui/filters";
import { EmptyState, Figures, PageHeader, pageClass } from "@/shared/ui/page";
import { ShowMore } from "@/shared/ui/show-more";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import { averageTicket, filterSales, isOpen, netProfit, paymentMethods, periodLabels, periodRange, periodTotals, statuses, statusLabels, type Period } from "../domain/sale";
import { SalesTable } from "./sales-table";

const keys = ["busca", "periodo", "situacao", "deck", "pagamento"] as const;

export function SalesView() {
  const { sales, decks, today } = useExample();
  const { values, set, clear, active, query, resetCount } = useUrlFilters(keys);
  const period: Period = values.periodo in periodLabels ? (values.periodo as Period) : "este-mes";
  const totals = periodTotals(sales, ...periodRange(period, today));
  const ticket = averageTicket(totals);
  const found = filterSales(sales, { search: values.busca, period, status: values.situacao, deck: values.deck, payment: values.pagamento }, today);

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
          ["Vendas pagas", String(totals.salesCount)],
          ["Ticket médio", ticket === null ? "Sem vendas" : formatCents(ticket)],
          ["Encomendas abertas", String(sales.filter(isOpen).length), "de qualquer período"],
        ]}
      />
      <div className="mt-9 flex flex-wrap gap-3">
        <SearchField key={resetCount} label="Buscar cliente ou deck" defaultValue={values.busca} onChange={(value) => set("busca", value)} />
        <SelectField label="Período" value={period} onChange={(value) => set("periodo", value === "este-mes" ? "" : value)} options={Object.entries(periodLabels)} />
        <SelectField
          label="Situação"
          value={values.situacao}
          onChange={(value) => set("situacao", value)}
          options={[["", "Todas"], ["abertas", "Em aberto"], ...statuses.map((status) => [status, statusLabels[status]] as const)]}
        />
        <SelectField label="Deck" value={values.deck} onChange={(value) => set("deck", value)} options={[["", "Todos"], ...decks.map((deck) => [deck.slug, deck.name] as const)]} />
        <SelectField label="Pagamento" value={values.pagamento} onChange={(value) => set("pagamento", value)} options={[["", "Todos"], ...paymentMethods.map((method) => [method, method] as const)]} />
      </div>
      <div className="mt-3 mb-4">
        <ResultCount count={found.length} one="venda" many="vendas" onClear={active ? clear : undefined} />
      </div>
      {found.length === 0 ? (
        <EmptyState title="Nenhuma venda com esses filtros" />
      ) : (
        <ShowMore key={query} items={found} step={20}>
          {(visible) => <SalesTable sales={visible} />}
        </ShowMore>
      )}
    </section>
  );
}
