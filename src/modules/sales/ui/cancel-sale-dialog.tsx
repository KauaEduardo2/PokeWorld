"use client";

import { useState } from "react";
import { send, useWorkspace } from "@/modules/workspace/store";
import { Dialog } from "@/shared/ui/dialog";
import type { Sale, SaleDetail } from "../domain/sale";
import { changeStatusAction } from "../server/actions";
import { ReturnToStock, useTakenBySale } from "./sale-stock";

type CancelSaleDialogProps = {
  sale: Pick<Sale, "id" | "version" | "status" | "deckName">;
  onClose: () => void;
  /** A venda já gravada como cancelada, depois de a janela fechar. */
  onCancelled: (saved: SaleDetail) => void;
  onFailure: (error: string) => void;
};

/** Confirma e cancela uma venda, na lista e na página dela. */
export function CancelSaleDialog({ sale, onClose, onCancelled, onFailure }: CancelSaleDialogProps) {
  const { keepSale } = useWorkspace();
  const [saving, setSaving] = useState(false);
  const { taken, error, loading } = useTakenBySale(sale.id, sale.status === "delivered");
  const [returned, setReturned] = useState(false);
  /** Cancelar antes de aparecer a pergunta sobre as cartas não teria volta. */
  const blocked = saving || loading;

  /** Com a gravação a caminho, fechar a janela daria a impressão de ter desistido. */
  function close() {
    if (!saving) onClose();
  }

  async function confirm() {
    if (blocked) return;
    setSaving(true);
    const result = await send(
      changeStatusAction({ id: sale.id, version: sale.version }, "cancelled", { moveStock: returned }),
    );
    onClose();
    if (!result.ok) {
      onFailure(result.error);
      return;
    }
    keepSale(result.value);
    onCancelled(result.value);
  }

  return (
    <Dialog label="Cancelar venda" onClose={close}>
      <h2 className="text-2xl font-semibold tracking-tight">Cancelar esta venda?</h2>
      <p className="mt-2 font-semibold break-words">
        Venda {sale.id}, {sale.deckName}
      </p>
      <p className="mt-2 text-ink-soft">
        {sale.status === "delivered"
          ? "Ela sai do faturamento. Devolva o Pix ao cliente por fora: o sistema não faz isso. "
          : ""}
        Ela sai da lista de vendas e só aparece na situação Cancelada. Uma venda cancelada não pode ser reaberta.
      </p>
      <ReturnToStock taken={taken} error={error} checked={returned} onChange={setReturned} />
      <div className="mt-7 flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" aria-disabled={saving} onClick={close}>
          Manter como está
        </button>
        <button type="button" className="btn-secondary text-danger" aria-disabled={blocked} onClick={confirm}>
          {saving ? "Salvando" : "Cancelar venda"}
        </button>
      </div>
    </Dialog>
  );
}
