"use client";

import { useState } from "react";
import { printName } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import type { SparePrint } from "@/modules/stock/domain/stock";
import { Dialog } from "@/shared/ui/dialog";
import type { PickingItem } from "../domain/picking";

type SparesDialogProps = {
  item: PickingItem;
  spares: readonly SparePrint[];
  /** Devolve o motivo quando não consegue. */
  onSwap: (cardId: string, quantity: number) => Promise<string | null>;
  onClose: () => void;
};

/** Usar no deck uma versão da mesma carta que a pessoa já tem. */
export function SparesDialog({ item: { card, needed, picked }, spares, onSwap, onClose }: SparesDialogProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = needed - picked;

  async function swap(cardId: string, quantity: number) {
    if (saving) return;
    setSaving(true);
    setError(await onSwap(cardId, quantity));
    setSaving(false);
  }

  return (
    <Dialog label="Usar outra versão" onClose={() => !saving && onClose()}>
      <h2 className="text-2xl font-semibold tracking-tight">Usar a versão que você tem?</h2>
      <p className="mt-2 text-ink-soft">
        {left === 1 ? "Falta" : "Faltam"} {left} de {printName(card)}. A outra versão vale o mesmo no jogo: a lista
        desta venda passa a pedir a versão escolhida, e a entrega baixa do estoque a carta certa.
      </p>
      <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {spares.map((spare) => {
          const quantity = Math.min(left, spare.copies);
          return (
            <li key={spare.card.id} className="flex flex-col">
              <CardImage card={spare.card} className="shadow-md" />
              <span className="mt-2 text-sm text-ink-soft">
                {spare.card.setCode} {spare.card.number}
              </span>
              <button
                type="button"
                aria-disabled={saving}
                onClick={() => swap(spare.card.id, quantity)}
                className="btn-primary mt-2 min-h-12 px-3"
              >
                {saving ? "Salvando" : `Usar ${quantity}`}
                <span className="sr-only"> de {printName(spare.card)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="panel-danger mt-4">
          {error}
        </p>
      )}
      <button type="button" onClick={onClose} aria-disabled={saving} className="btn-secondary mt-5 min-h-12">
        Voltar
      </button>
    </Dialog>
  );
}
