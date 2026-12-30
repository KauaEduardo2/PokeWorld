"use client";

import Image from "next/image";
import Link from "next/link";
import { cardImageUrl } from "@/integrations/card-images";
import { useWorkspace } from "@/modules/workspace/store";
import { formatShortDay } from "@/shared/date";
import { formatCents } from "@/shared/money";
import { saleDay, type Sale } from "../domain/sale";
import { StatusBadge } from "./status-badge";

const wide = "hidden lg:table-cell";

export function SalesTable({ sales }: { sales: readonly Sale[] }) {
  const { cardIndex, figuresOf } = useWorkspace();
  return (
    <table className="w-full tabular-nums max-md:text-sm [&_:is(th,td)+:is(th,td)]:pl-3">
      <thead className="text-left text-sm text-ink-soft [&_th]:pb-2 [&_th]:font-normal">
        <tr>
          <th scope="col">Venda</th>
          <th scope="col" className={wide}>Data</th>
          <th scope="col" className="hidden md:table-cell">Situação</th>
          <th scope="col" className={`text-right ${wide}`}>Custo</th>
          <th scope="col" className="text-right">Valor</th>
          <th scope="col" className="text-right">Lucro</th>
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
                  {cover?.image ? (
                    <Image
                      src={cardImageUrl(cover.image)}
                      alt=""
                      width={245}
                      height={337}
                      className="h-9 w-[52px] shrink-0 rounded-md object-cover object-[50%_22%] outline outline-black/10 max-sm:hidden"
                    />
                  ) : (
                    <span className="h-9 w-[52px] shrink-0 rounded-md bg-sky max-sm:hidden" />
                  )}
                  <div>
                    <Link href={`/vendas/${sale.id}`} className="text-link inline-flex min-h-11 items-center font-semibold">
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
              <td className={`text-right text-ink-soft ${wide}`}>{costCents === null ? "Incompleto" : formatCents(costCents)}</td>
              <td className="text-right">{formatCents(sale.priceCents)}</td>
              <td className={`text-right ${cancelled || profitCents === null ? "text-ink-soft" : profitCents < 0 ? "text-danger" : "text-gain"}`}>
                {cancelled ? "Cancelada" : profitCents === null ? "Indefinido" : formatCents(profitCents)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
