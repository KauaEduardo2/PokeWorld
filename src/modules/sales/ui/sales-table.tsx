"use client";

import Link from "next/link";
import { useWorkspace } from "@/modules/workspace/store";
import { formatShortDay } from "@/shared/date";
import { formatCents } from "@/shared/money";
import { saleDay, type Sale } from "../domain/sale";
import { SaleThumb } from "./sale-thumb";
import { StatusBadge } from "./status-badge";

const wide = "hidden lg:table-cell";

/** Com `onCancel`, cada venda ainda não cancelada ganha o botão de cancelar. */
export function SalesTable({ sales, onCancel }: { sales: readonly Sale[]; onCancel?: (sale: Sale) => void }) {
  const { cardIndex, figuresOf } = useWorkspace();
  return (
    <table className="w-full tabular-nums max-md:text-sm [&_:is(th,td)+:is(th,td)]:pl-3">
      <thead className="text-left text-sm text-ink-soft [&_th]:pb-2 [&_th]:font-normal">
        <tr>
          <th scope="col">Venda</th>
          <th scope="col" className={wide}>
            Data
          </th>
          <th scope="col" className="hidden md:table-cell">
            Situação
          </th>
          <th scope="col" className={`text-right ${wide}`}>
            Custo
          </th>
          <th scope="col" className="text-right">
            Valor
          </th>
          <th scope="col" className="text-right">
            Lucro
          </th>
          {onCancel && (
            <th scope="col">
              <span className="sr-only">Ações</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody className="[&_td]:border-t [&_td]:border-line [&_td]:py-2.5">
        {sales.map((sale) => {
          const { costCents, profitCents } = figuresOf(sale);
          const cover = cardIndex.get(sale.coverCardId ?? "");
          const cancelled = sale.status === "cancelled";
          return (
            <tr key={sale.id} className="transition-colors hover:bg-sky/40">
              <td>
                <div className="flex items-center gap-2.5 md:gap-3.5">
                  <SaleThumb cover={cover} className="max-sm:hidden" />
                  <div>
                    <Link
                      href={`/vendas/${sale.id}`}
                      className="text-link inline-flex min-h-11 items-center font-semibold"
                    >
                      {sale.deckName}
                      <span className="sr-only">, venda {sale.id}</span>
                    </Link>
                    <span className="block text-sm text-ink-soft">
                      {sale.customer ?? "Sem cliente"}
                      <span className="lg:hidden">, {formatShortDay(saleDay(sale))}</span>
                    </span>
                    <span className="mt-1 block md:hidden">
                      <StatusBadge status={sale.status} />
                    </span>
                  </div>
                </div>
              </td>
              <td className={`text-ink-soft ${wide}`}>{formatShortDay(saleDay(sale))}</td>
              <td className="hidden md:table-cell">
                <StatusBadge status={sale.status} />
              </td>
              <td className={`text-right text-ink-soft ${wide}`}>
                {costCents === null ? "Incompleto" : formatCents(costCents)}
              </td>
              <td className="text-right">{formatCents(sale.priceCents)}</td>
              <td
                className={`text-right ${cancelled || profitCents === null ? "text-ink-soft" : profitCents < 0 ? "text-danger" : "text-gain"}`}
              >
                {cancelled ? "Cancelada" : profitCents === null ? "Indefinido" : formatCents(profitCents)}
              </td>
              {onCancel && (
                <td className="w-11 text-right">
                  {!cancelled && (
                    <button
                      type="button"
                      aria-label={`Cancelar venda ${sale.id}, ${sale.deckName}`}
                      title="Cancelar venda"
                      onClick={() => onCancel(sale)}
                      className="inline-grid size-11 cursor-pointer place-items-center rounded-full text-ink-soft transition-colors hover:bg-danger-soft hover:text-danger-ink"
                    >
                      <TrashIcon />
                    </button>
                  )}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const TrashIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-5"
  >
    <path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
  </svg>
);
