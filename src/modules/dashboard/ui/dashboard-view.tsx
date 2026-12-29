"use client";

import Link from "next/link";
import { exampleMonthKeys } from "@/modules/example/data";
import { useExample } from "@/modules/example/store";
import { averageTicket, isOpen, netProfit, newestFirst, periodTotals } from "@/modules/sales/domain/sale";
import { SalesTable } from "@/modules/sales/ui/sales-table";
import { formatCents } from "@/shared/money";
import { Figures } from "@/shared/ui/page";
import { changePercent, describeChange, monthName } from "../domain/results";
import { Hero } from "./hero";
import { Orders } from "./orders";
import { ResultsChart } from "./results-chart";
import { Trail } from "./trail";

export function DashboardView() {
  const { sales } = useExample();
  const months = exampleMonthKeys.map((month) => ({ month, ...periodTotals(sales, `${month}-01`, `${month}-31`) }));
  const [previous, current] = months.slice(-2);
  if (!previous || !current) throw new Error("O painel precisa de dois meses de dados.");
  const profit = netProfit(current);
  const ticket = averageTicket(current);
  const latest = sales.toSorted(newestFirst).slice(0, 5);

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
            ["Taxas e envio", formatCents(current.feesCents)],
            ["Ticket médio", ticket === null ? "Sem vendas" : formatCents(ticket)],
            ["Decks vendidos", String(current.salesCount)],
          ]}
        />
      </div>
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
        <SalesTable sales={latest} />
      </section>
      <Trail />
    </>
  );
}
