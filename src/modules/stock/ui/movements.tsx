"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { send, useWorkspace } from "@/modules/workspace/store";
import { businessDay, formatDay, formatTime, previousDay } from "@/shared/date";
import { reasonLabels, type StockMovement } from "../domain/stock";
import { listMovementsAction } from "../server/actions";

type Page = { items: StockMovement[]; nextCursor: string | null };

function dayName(day: string, today: string) {
  if (day === today) return "Hoje";
  if (day === previousDay(today)) return "Ontem";
  return formatDay(day);
}

/** Entradas e saídas por dia; com `cardId`, só as de uma carta. `revision` muda quando algo foi gravado. */
export function Movements({
  cardId,
  revision,
  heading: Heading,
}: {
  cardId?: string;
  revision: number;
  heading: "h3" | "h4";
}) {
  const { today, cardIndex } = useWorkspace();
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let current = true;
    void send(listMovementsAction({ cardId })).then((result) => {
      if (!current) return;
      setError(result.ok ? null : result.error);
      if (result.ok) setPage(result.value);
    });
    return () => {
      current = false;
    };
  }, [cardId, revision]);

  async function loadMore() {
    if (loading || !page?.nextCursor) return;
    setLoading(true);
    const result = await send(listMovementsAction({ cardId, before: page.nextCursor }));
    setLoading(false);
    setError(result.ok ? null : result.error);
    // Se algo foi gravado enquanto isso, a lista recomeçou e esta parte já não a continua.
    if (result.ok)
      setPage((now) =>
        now === page ? { items: [...now.items, ...result.value.items], nextCursor: result.value.nextCursor } : now,
      );
  }

  if (error && !page)
    return (
      <p role="alert" className="panel-danger mt-3">
        {error}
      </p>
    );
  if (!page) return <p className="mt-3 text-ink-soft">Carregando</p>;
  if (page.items.length === 0) return <p className="mt-3 text-ink-soft">Nada registrado ainda.</p>;

  return (
    <>
      {[...Map.groupBy(page.items, ({ createdAt }) => businessDay(new Date(createdAt)))].map(([day, items]) => (
        <section key={day} className="mt-4">
          <Heading className="mb-1 text-sm font-semibold text-ink-soft">{dayName(day, today)}</Heading>
          <ul className="divide-y divide-line border-y border-line">
            {items.map((item) => {
              const card = cardIndex.get(item.cardId);
              return (
                <li key={item.id} className="flex items-center gap-3 py-2">
                  <span
                    className={`w-12 shrink-0 text-lg font-semibold tabular-nums ${item.delta > 0 ? "text-gain" : "text-danger"}`}
                  >
                    {item.delta > 0 ? "+" : "−"}
                    {Math.abs(item.delta)}
                  </span>
                  {!cardId && <span className="w-9 shrink-0">{card && <CardImage card={card} />}</span>}
                  <div className="min-w-0 flex-1">
                    {!cardId && (
                      <p className="leading-tight font-semibold">
                        {item.name}{" "}
                        <span className="font-normal text-ink-soft">
                          {item.setCode} {item.number}
                        </span>
                      </p>
                    )}
                    <p className="text-sm text-ink-soft">
                      {item.saleNumber === null ? (
                        `${reasonLabels[item.reason]}${item.purchaseNumber === null ? "" : ` ${item.purchaseNumber}`}`
                      ) : (
                        <Link href={`/vendas/${item.saleNumber}`} className="text-link inline-block py-0.5">
                          {reasonLabels[item.reason]} {item.saleNumber}
                        </Link>
                      )}
                      , {item.balanceAfter === 1 ? "ficou 1" : `ficaram ${item.balanceAfter}`}
                    </p>
                  </div>
                  <time dateTime={item.createdAt} className="text-sm text-ink-soft tabular-nums">
                    {formatTime(new Date(item.createdAt))}
                  </time>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {error && (
        <p role="alert" className="panel-danger mt-3">
          {error}
        </p>
      )}
      {page.nextCursor && (
        <button type="button" onClick={loadMore} aria-disabled={loading} className="btn-secondary mt-4">
          {loading ? "Carregando" : "Mostrar mais"}
        </button>
      )}
    </>
  );
}
