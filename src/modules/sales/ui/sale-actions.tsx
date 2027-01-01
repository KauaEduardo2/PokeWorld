"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeckIssues } from "@/modules/decks/ui/deck-issues";
import { send, useWorkspace } from "@/modules/workspace/store";
import { formatCents } from "@/shared/money";
import { countCards } from "@/shared/text";
import { Dialog } from "@/shared/ui/dialog";
import { useFocusAfter } from "@/shared/ui/use-focus-after";
import { pickingProgress, type PickIndex } from "../domain/picking";
import { canEdit, deliveryBlockers, type SaleDetail } from "../domain/sale";
import type { StatusOptions } from "../domain/sale-input";
import { changeStatusAction } from "../server/actions";
import { CancelSaleDialog } from "./cancel-sale-dialog";
import { FinishDialog } from "./finish-dialog";
import { PickingBar } from "./picking-progress";
import { TakeFromStock } from "./sale-stock";

/** O título da página da venda. */
export const titleId = "sale-title";

export const standardCostText = (count: number) =>
  count === 1 ? "1 carta está com o custo padrão." : `${count} cartas estão com o custo padrão.`;

/** `summary` só existe enquanto a venda pode ser editada. */
export function SaleActions({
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
