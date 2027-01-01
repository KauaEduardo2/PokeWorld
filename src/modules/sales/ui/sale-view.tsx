"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { isInRotation } from "@/modules/catalog/domain/card";
import { CardList, type CardLine } from "@/modules/catalog/ui/card-list";
import { resolveCards } from "@/modules/decks/domain/deck";
import { DeckArt } from "@/modules/decks/ui/deck-art";
import { DeckIssues } from "@/modules/decks/ui/deck-issues";
import { send, useWorkspace } from "@/modules/workspace/store";
import { formatDay } from "@/shared/date";
import { formatCents } from "@/shared/money";
import { countCards } from "@/shared/text";
import { Dialog } from "@/shared/ui/dialog";
import { BackLink, EmptyState, pageClass } from "@/shared/ui/page";
import { Scene } from "@/shared/ui/scene";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { useFocusAfter } from "@/shared/ui/use-focus-after";
import { useRefreshIfStale } from "@/shared/ui/use-refresh-if-stale";
import { pickingProgress, picksOfSale, type PickIndex, type SalePick } from "../domain/picking";
import { canEdit, deliveryBlockers, progress, statusLabels, type SaleDetail } from "../domain/sale";
import type { StatusOptions } from "../domain/sale-input";
import { changeStatusAction } from "../server/actions";
import { CancelSaleDialog } from "./cancel-sale-dialog";
import { FinishDialog } from "./finish-dialog";
import { PickingBar } from "./picking-progress";
import { TakeFromStock } from "./sale-stock";
import { StatusBadge } from "./status-badge";

const titleId = "sale-title";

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
        <Actions sale={sale} picks={picks} summary={summary} />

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

const standardCostText = (count: number) =>
  count === 1 ? "1 carta está com o custo padrão." : `${count} cartas estão com o custo padrão.`;

/** `summary` só existe enquanto a venda pode ser editada. */
function Actions({
  sale,
  picks,
  summary,
}: {
  sale: SaleDetail;
  picks: PickIndex;
  summary: ReturnType<ReturnType<typeof useWorkspace>["summaryOf"]> | null;
}) {
  const { cardIndex, marks, keepSale } = useWorkspace();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"finish" | "deliver" | "cancel" | null>(null);
  const [moveStock, setMoveStock] = useState(true);
  const focusAfter = useFocusAfter();
  if (sale.status === "cancelled") return null;
  const picking = pickingProgress(sale.list, picks);
  const incomplete = picking.missing > 0 || picking.leftovers.length > 0;
  const pickingHref = `/vendas/${sale.id}/montagem`;
  const standard = summary?.standardCost.length ?? 0;
  const blocked = deliveryBlockers(sale.list, cardIndex, marks).length > 0;

  /** Com a gravação a caminho, fechar a janela daria a impressão de ter desistido. */
  function closeDialog() {
    if (!saving) setDialog(null);
  }

  async function change(to: Parameters<typeof changeStatusAction>[1], options?: StatusOptions) {
    if (saving) return;
    setSaving(true);
    setFailure(null);
    const result = await send(changeStatusAction({ id: sale.id, version: sale.version }, to, options));
    setSaving(false);
    setDialog(null);
    if (!result.ok) {
      setFailure(result.error);
      // As cartas separadas podem ter mudado em outro aparelho.
      router.refresh();
      return;
    }
    keepSale(result.value);
    focusAfter(focusTitle);
  }

  return (
    <div>
      {summary && (
        <div className="mb-4 empty:hidden">
          <DeckIssues list={sale.list} summary={summary} editHref={`/vendas/${sale.id}/editar`} />
          {sale.status === "done" && blocked && (
            <p className="mt-3">Para entregar, todas as cartas precisam estar definidas.</p>
          )}
        </div>
      )}
      {failure && (
        <p role="alert" className="panel-danger mb-4">
          {failure}
        </p>
      )}
      {sale.status === "assembling" && (picking.total > 0 || incomplete) && (
        <div className="mb-5 max-w-md">
          <PickingBar progress={picking} />
          <Link
            href={pickingHref}
            className={`${picking.complete ? "btn-secondary" : "btn-primary"} mt-4 min-h-14 w-full text-lg`}
          >
            Separar cartas
          </Link>
        </div>
      )}
      {/* Sem nada separado, a pessoa montou sem usar a tela de montagem: não há o que avisar. */}
      {sale.status === "done" && picking.picked > 0 && picking.missing > 0 && (
        <p className="panel-warning mb-4">
          Concluído com {countCards(picking.missing)} por separar. A lista de compras não pede cartas de deck concluído:
          para receber o que falta, volte para a montagem.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {/* O botão da etapa seguinte nasce no mesmo lugar: um clique duplo avançaria duas. */}
        {sale.status === "quote" && (
          <button
            type="button"
            className="btn-primary"
            aria-disabled={saving}
            onClick={(event) => event.detail <= 1 && change("assembling")}
          >
            Começar a montar
          </button>
        )}
        {sale.status === "assembling" && (
          <button
            type="button"
            className={picking.complete ? "btn-primary" : "btn-secondary"}
            aria-disabled={saving}
            onClick={(event) => {
              if (event.detail > 1) return;
              if (incomplete) setDialog("finish");
              else void change("done");
            }}
          >
            Marcar como concluído
          </button>
        )}
        {sale.status === "done" && (
          <button
            type="button"
            className="btn-primary disabled:cursor-not-allowed"
            disabled={blocked}
            onClick={() => setDialog("deliver")}
          >
            Marcar como entregue
          </button>
        )}
        {sale.status === "done" && (
          <button type="button" className="btn-secondary" aria-disabled={saving} onClick={() => change("assembling")}>
            Voltar para a montagem
          </button>
        )}
        {canEdit(sale) && (
          <Link href={`/vendas/${sale.id}/editar`} className="btn-secondary">
            Editar
          </Link>
        )}
        <button
          type="button"
          className="btn-secondary text-danger"
          onClick={() => {
            setFailure(null);
            setDialog("cancel");
          }}
        >
          Cancelar venda
        </button>
      </div>

      {dialog === "finish" && (
        <FinishDialog
          progress={picking}
          pendingLines={sale.list.pendingLines}
          saving={saving}
          onConfirm={() => change("done", { missing: picking.missing })}
          onClose={closeDialog}
          stay={
            <Link href={pickingHref} className="btn-primary min-h-12">
              Separar cartas
            </Link>
          }
        />
      )}
      {dialog === "deliver" && (
        <Dialog label="Marcar como entregue" onClose={closeDialog}>
          <h2 className="text-2xl font-semibold tracking-tight">Entregar e receber {formatCents(sale.priceCents)}?</h2>
          <p className="mt-2 text-ink-soft">
            O Pix entra no faturamento de hoje. As cartas e os custos ficam guardados, e a venda não poderá mais ser
            editada.
          </p>
          {standard > 0 && (
            <p className="panel-warning mt-4">
              {standardCostText(standard)} Depois da entrega, esse valor não muda mais nesta venda.
            </p>
          )}
          <TakeFromStock cards={sale.list.cards} checked={moveStock} onChange={setMoveStock} />
          <div className="mt-7 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              aria-disabled={saving}
              onClick={() => change("delivered", { moveStock })}
            >
              {saving ? "Salvando" : "Confirmar entrega"}
            </button>
            <button type="button" className="btn-secondary" aria-disabled={saving} onClick={closeDialog}>
              Voltar
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "cancel" && (
        <CancelSaleDialog
          sale={sale}
          onClose={() => setDialog(null)}
          onFailure={setFailure}
          onCancelled={() => focusAfter(focusTitle)}
        />
      )}
    </div>
  );
}

// O botão usado pode sumir com a mudança; o título é um lugar estável para o foco.
const focusTitle = () => document.getElementById(titleId)?.focus();

/** A venda usa uma carta que entrou no catálogo depois que esta aba abriu: só a página inteira a traz. */
export function ReloadPage() {
  useEffect(() => window.location.reload(), []);
  return null;
}

export function SaleNotFound() {
  return (
    <div className={pageClass}>
      <EmptyState title="Esta venda não existe ou não pode ser editada">
        <Link href="/vendas" className="btn-secondary">
          Ver todas as vendas
        </Link>
      </EmptyState>
    </div>
  );
}
