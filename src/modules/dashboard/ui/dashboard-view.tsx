"use client";

import Link from "next/link";
import { useWorkspace } from "@/modules/workspace/store";
import {
  averageTicket,
  isListed,
  isOpen,
  netProfit,
  newestFirst,
  periodTotals,
  RECENT_MONTHS,
} from "@/modules/sales/domain/sale";
import { SalesTable } from "@/modules/sales/ui/sales-table";
import { lastMonths, monthRange } from "@/shared/date";
import { formatCents } from "@/shared/money";
import { EmptyState, Figures } from "@/shared/ui/page";
import { changePercent, describeChange, monthName } from "../domain/results";
import { Hero } from "./hero";
import { Orders } from "./orders";
import { ResultsChart } from "./results-chart";
import { Trail } from "./trail";

export function DashboardView({ partner, badges }: { partner: React.ReactNode; badges: React.ReactNode }) {
  const { sales, older, today } = useWorkspace();
  const months = lastMonths(today, RECENT_MONTHS).map((month) => ({
    month,
    ...periodTotals(sales, ...monthRange(month)),
  }));
  const [previous, current] = months.slice(-2);
  if (!previous || !current) throw new Error("O painel precisa de dois meses de dados.");
  const profit = netProfit(current);
  const ticket = averageTicket(current);
  const latest = sales
    .filter((sale) => isListed(sale))
    .toSorted(newestFirst)
    .slice(0, 5);
  const hasSales = sales.length + older.total > 0;

  return (
    <>
      <Hero
        title={`Resultado de ${monthName(current.month)}`}
        profit={formatCents(profit)}
        change={`de lucro líquido, ${describeChange(changePercent(profit, netProfit(previous)), monthName(previous.month))}`}
      />
      <div className="px-3 py-7 md:px-8">
        <Figures
          items={[
            ["Faturamento", formatCents(current.revenueCents)],
            ["Custo das cartas", formatCents(current.cardCostCents)],
            ["Ticket médio", ticket === null ? "Sem vendas" : formatCents(ticket)],
            ["Decks vendidos", String(current.salesCount)],
          ]}
        />
      </div>
      {partner}
      {badges}
      <div className="grid gap-12 border-t border-line px-3 py-8 md:px-8 xl:grid-cols-[1.5fr_1fr]">
        <section>
          <h2 className="mb-3 text-lg font-semibold">Faturamento e lucro</h2>
          <ResultsChart months={months} />
        </section>
        <section>
          <h2 className="mb-3 text-lg font-semibold">Encomendas em andamento</h2>
          <Orders sales={sales.filter(isOpen)} />
        </section>
      </div>
      <section className="border-t border-line px-3 py-8 md:px-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Últimas vendas</h2>
          <Link href="/vendas" className="text-link flex min-h-11 items-center text-tone">
            Ver todas
          </Link>
        </div>
        {latest.length > 0 ? (
          <SalesTable sales={latest} />
        ) : (
          <EmptyState
            title={
              hasSales
                ? older.active > 0
                  ? `Nenhuma venda nos últimos ${RECENT_MONTHS} meses`
                  : "Nenhuma venda ativa"
                : "Nenhuma venda ainda"
            }
          >
            <Link href="/vendas/nova" className="btn-secondary">
              {hasSales ? "Criar uma venda" : "Criar a primeira venda"}
            </Link>
          </EmptyState>
        )}
      </section>
      <Trail />
    </>
  );
}
