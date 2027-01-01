"use client";

import Link from "next/link";
import { useMemo } from "react";
import { isInRotation } from "@/modules/catalog/domain/card";
import { CardList, type CardLine } from "@/modules/catalog/ui/card-list";
import { resolveCards } from "@/modules/decks/domain/deck";
import { DeckArt } from "@/modules/decks/ui/deck-art";
import { useWorkspace } from "@/modules/workspace/store";
import { formatDay } from "@/shared/date";
import { formatCents } from "@/shared/money";
import { BackLink, pageClass } from "@/shared/ui/page";
import { Scene } from "@/shared/ui/scene";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { useRefreshIfStale } from "@/shared/ui/use-refresh-if-stale";
import { picksOfSale, type SalePick } from "../domain/picking";
import { canEdit, progress, statusLabels, type SaleDetail } from "../domain/sale";
import { SaleActions, standardCostText, titleId } from "./sale-actions";
import { ReloadPage } from "./sale-missing";
import { StatusBadge } from "./status-badge";

type SaleViewProps = { sale: SaleDetail; picks: readonly SalePick[]; loadedAt: number };

export function SaleView({ sale: loaded, picks: loadedPicks, loadedAt }: SaleViewProps) {
  useRefreshIfStale(loadedAt);
  const picks = useMemo(() => picksOfSale(loadedPicks, loaded.id), [loadedPicks, loaded.id]);
  const { latest, knows, cardIndex, marks, figuresOf, summaryOf } = useWorkspace();
  const sale = latest(loaded);
  if (!knows(sale)) return <ReloadPage />;

  const cover = cardIndex.get(sale.coverCardId ?? "");
  const { costCents, profitCents } = figuresOf(sale);
  const summary = canEdit(sale) ? summaryOf(sale.list) : null;
  const standard = summary?.standardCost.length ?? 0;
  const cancelled = sale.status === "cancelled";
  const soldCards = new Map(sale.soldCards?.map((line) => [line.cardId, line]));
  const lines: CardLine[] = resolveCards(sale.soldCards ?? sale.list.cards, cardIndex).map(({ card, quantity }) => {
    const sold = soldCards.get(card.id);
    if (!sold) return { card, quantity, unitCostCents: card.costCents };
    return {
      card: { ...card, name: sold.name, setCode: sold.setCode, number: sold.number },
      quantity,
      unitCostCents: sold.unitCostCents,
    };
  });
  const rows: [label: string, value: string][] = [
    ["Valor da venda", formatCents(sale.priceCents)],
    ["Custo das cartas", costCents === null ? "Incompleto" : formatCents(-costCents)],
  ];

  return (
    <div style={toneStyle(toneOf(cover))} className={pageClass}>
      <BackLink href="/vendas">Todas as vendas</BackLink>
      <Scene className="flex min-h-96 items-end p-6 md:min-h-72 md:p-8">
        <DeckArt cover={cover} />
        <div className="relative z-10">
          <StatusBadge status={sale.status} />
          <h1
            id={titleId}
            tabIndex={-1}
            className="mt-3 max-w-md text-4xl break-words font-semibold tracking-tight md:text-5xl"
          >
            {sale.deckName}
          </h1>
          <p className="mt-2 text-tone">
            Venda {sale.id}, {sale.customer ? `para ${sale.customer}` : "sem cliente informado"}
          </p>
        </div>
      </Scene>

      <div className="space-y-10 py-8 md:px-4">
        {!cancelled && <Progress sale={sale} />}
        <SaleActions sale={sale} picks={picks} summary={summary} />

        <div className="grid gap-10 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 text-xl font-semibold">Resultado</h2>
            <dl className="tabular-nums">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-1.5">
                  <dt className="text-ink-soft">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div className="mt-2 flex justify-between gap-4 border-t border-line pt-3 text-lg font-semibold">
                <dt>{sale.status === "delivered" ? "Lucro" : cancelled ? "Lucro não realizado" : "Lucro previsto"}</dt>
                <dd className={cancelled || profitCents === null ? "" : profitCents < 0 ? "text-danger" : "text-gain"}>
                  {profitCents === null ? "Indefinido" : formatCents(profitCents)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-ink-soft">
              {cancelled
                ? "Venda cancelada não entra no faturamento nem no lucro do período."
                : sale.soldCards
                  ? "Custos guardados na entrega. Mudar o preço das cartas não altera esta venda."
                  : "O custo acompanha a lista e o preço das cartas até a entrega."}
            </p>
            {standard > 0 && (
              <p className="mt-3">
                {standardCostText(standard)}{" "}
                <Link
                  href="/cartas?situacao=padrao-em-aberto"
                  className="text-link inline-flex min-h-11 items-center font-semibold"
                >
                  Ajustar custos
                </Link>
              </p>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-xl font-semibold">Detalhes</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
              <dt className="text-ink-soft">Orçamento</dt>
              <dd>{formatDay(sale.quotedOn)}</dd>
              <dt className="text-ink-soft">{sale.deliveredOn ? "Entregue" : "Entregar até"}</dt>
              <dd>
                {sale.deliveredOn ? formatDay(sale.deliveredOn) : sale.dueOn ? formatDay(sale.dueOn) : "Sem prazo"}
              </dd>
              {sale.notes && (
                <>
                  <dt className="text-ink-soft">Observações</dt>
                  <dd className="whitespace-pre-wrap">{sale.notes}</dd>
                </>
              )}
            </dl>
          </section>
        </div>

        <section>
          <h2 className="mb-5 text-xl font-semibold">{sale.soldCards ? "Cartas vendidas" : "Cartas do deck"}</h2>
          {lines.length === 0 ? (
            <p className="text-ink-soft">Nenhuma carta definida.</p>
          ) : (
            <CardList lines={lines} isFlagged={(card) => canEdit(sale) && !isInRotation(card, marks)} />
          )}
        </section>
        {sale.list.text && (
          <details>
            <summary className="min-h-11 cursor-pointer font-semibold">Lista original</summary>
            <pre className="mt-2 rounded-2xl bg-sky/50 p-5 font-sans break-words whitespace-pre-wrap">
              {sale.list.text}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}

function Progress({ sale }: { sale: SaleDetail }) {
  const current = progress.indexOf(sale.status);
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Andamento">
      {progress.map((status, index) => (
        <li
          key={status}
          aria-current={index === current ? "step" : undefined}
          className={index <= current ? "font-semibold" : "text-ink-soft"}
        >
          <span
            className={`mb-2 block h-2 rounded-full transition-colors duration-500 ${index <= current ? "bg-tone" : "bg-line"}`}
          />
          <span className="text-sm md:text-base">{statusLabels[status]}</span>
        </li>
      ))}
    </ol>
  );
}
