"use client";

import Image from "next/image";
import Link from "next/link";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { useWorkspace } from "@/modules/workspace/store";
import { progress, statusLabels, type Sale } from "@/modules/sales/domain/sale";
import { formatShortDay } from "@/shared/date";

export function Orders({ sales }: { sales: readonly Sale[] }) {
  const { cardIndex } = useWorkspace();
  if (sales.length === 0) return <p className="text-ink-soft">Nenhuma encomenda aberta.</p>;
  return (
    <ul>
      {sales.map((sale) => {
        const pokemonId = cardIndex.get(sale.coverCardId ?? "")?.pokemonId;
        const step = progress.indexOf(sale.status) + 1;
        return (
          <li key={sale.id} className="flex items-center gap-3.5 py-2.5">
            {pokemonId && (
              <Image src={artworkUrl(pokemonId)} alt="" width={96} height={96} className="size-12 object-contain" />
            )}
            <div className="min-w-0 flex-1">
              <Link href={`/vendas/${sale.id}`} className="text-link font-semibold">
                {sale.deckName}
                <span className="sr-only">, venda {sale.id}</span>
              </Link>
              <p className="text-sm text-ink-soft">
                {sale.customer ?? "Sem cliente"}
                {sale.dueOn && `, até ${formatShortDay(sale.dueOn)}`}
              </p>
            </div>
            <div className="text-right">
              <div className="mb-1 flex justify-end gap-[3px]" aria-hidden="true">
                {progress.map((status, index) => (
                  <span
                    key={status}
                    className={`h-[13px] w-[9px] rounded-xs transition-colors duration-500 ${index < step ? "bg-tone" : "bg-line"}`}
                  />
                ))}
              </div>
              <p className="text-sm text-ink-soft">{statusLabels[sale.status]}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
