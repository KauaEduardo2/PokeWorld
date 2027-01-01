import { useEffect, useRef, useState } from "react";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { countCopies } from "@/modules/decks/domain/deck";
import { send, useWorkspace } from "@/modules/workspace/store";
import { businessDay, formatDay } from "@/shared/date";
import { formatCents } from "@/shared/money";
import { countCards } from "@/shared/text";
import { Dialog } from "@/shared/ui/dialog";
import { cardsCents, type Purchase, type PurchasePage } from "../domain/purchase";
import { listPurchasesAction } from "../server/actions";

const SHOWN_CARDS = 7;

type PurchasesDialogProps = {
  /** Devolve o motivo quando não consegue desfazer. */
  onUndo: (number: number) => Promise<string | null>;
  onClose: () => void;
};

/** O histórico de compras. A mais recente que ainda vale pode ser desfeita. */
export function PurchasesDialog({ onUndo, onClose }: PurchasesDialogProps) {
  const [page, setPage] = useState<PurchasePage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [undoing, setUndoing] = useState<Purchase | null>(null);

  useEffect(() => {
    let current = true;
    void send(listPurchasesAction({})).then((result) => {
      if (!current) return;
      if (result.ok) setPage(result.value);
      else setError(result.error);
    });
    return () => {
      current = false;
    };
  }, []);

  async function loadMore() {
    if (loading || !page?.nextCursor) return;
    setLoading(true);
    const result = await send(listPurchasesAction({ before: page.nextCursor }));
    setLoading(false);
    setError(result.ok ? null : result.error);
    // Na última parte o botão some, e o foco se perderia com ele.
    if (result.ok && result.value.nextCursor === null) closeButton.current?.focus();
    if (result.ok) setPage({ ...result.value, items: [...page.items, ...result.value.items] });
  }

  if (undoing) return <UndoDialog purchase={undoing} onUndo={onUndo} onClose={onClose} />;
  return (
    <Dialog label="Compras feitas" onClose={onClose}>
      <h2 className="text-2xl font-semibold tracking-tight">Compras feitas</h2>
      {!page && !error && <p className="mt-3 text-ink-soft">Carregando</p>}
      {page?.items.length === 0 && <p className="mt-3 text-ink-soft">Nenhuma compra registrada ainda.</p>}
      {page && page.items.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {page.items.map((purchase) => (
            <PurchaseRow
              key={purchase.number}
              purchase={purchase}
              onUndo={purchase.number === page.undoable ? () => setUndoing(purchase) : undefined}
            />
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="panel-danger mt-4">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        {page?.nextCursor && (
          <button type="button" onClick={loadMore} aria-disabled={loading} className="btn-secondary">
            {loading ? "Carregando" : "Mostrar mais"}
          </button>
        )}
        <button ref={closeButton} type="button" onClick={onClose} className="btn-secondary">
          Fechar
        </button>
      </div>
    </Dialog>
  );
}

function PurchaseRow({ purchase, onUndo }: { purchase: Purchase; onUndo: (() => void) | undefined }) {
  const { cardIndex } = useWorkspace();
  const { number, createdAt, undone, shippingCents, cards } = purchase;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <div>
          <h3 className="font-semibold">
            Compra {number}
            {undone && (
              <span className="ml-2 rounded-full bg-neutral-soft px-2.5 py-0.5 text-sm text-neutral-ink">Desfeita</span>
            )}
          </h3>
          <p className="text-sm text-ink-soft tabular-nums">
            <time dateTime={createdAt}>{formatDay(businessDay(new Date(createdAt)))}</time>,{" "}
            {countCards(countCopies(cards))}
            {shippingCents > 0 && `, frete de ${formatCents(shippingCents)}`}
          </p>
        </div>
        <p className={`text-lg font-semibold tabular-nums ${undone ? "text-ink-soft line-through" : ""}`}>
          {formatCents(cardsCents(cards) + shippingCents)}
        </p>
      </div>
      <details className="mt-2">
        <summary className="flex min-h-14 cursor-pointer items-center gap-4">
          <span className="flex" aria-hidden="true">
            {cards.slice(0, SHOWN_CARDS).map(({ cardId }) => {
              const card = cardIndex.get(cardId);
              return (
                card && (
                  <span key={cardId} className="-mr-3 w-10">
                    <CardImage card={card} className="shadow-md" />
                  </span>
                )
              );
            })}
          </span>
          <span className="text-link ml-3 text-sm">
            Ver cartas<span className="sr-only"> da compra {number}</span>
          </span>
        </summary>
        <ul className="mt-2 text-sm">
          {cards.map((card) => (
            <li key={card.cardId} className="flex justify-between gap-4 py-1 tabular-nums">
              <span>
                {card.quantity} {card.name}{" "}
                <span className="text-ink-soft">
                  {card.setCode} {card.number}
                </span>
              </span>
              <span className="shrink-0">{formatCents(card.unitCostCents)} cada</span>
            </li>
          ))}
        </ul>
      </details>
      {onUndo && (
        <button type="button" onClick={onUndo} className="text-link min-h-11 text-sm">
          Desfazer a compra {number}
        </button>
      )}
    </li>
  );
}

function UndoDialog({
  purchase,
  onUndo,
  onClose,
}: {
  purchase: Purchase;
  onUndo: PurchasesDialogProps["onUndo"];
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = countCopies(purchase.cards);

  function close() {
    if (!saving) onClose();
  }

  async function confirm() {
    if (saving) return;
    setSaving(true);
    setError(null);
    const failure = await onUndo(purchase.number);
    setSaving(false);
    setError(failure);
  }

  return (
    <Dialog label={`Desfazer a compra ${purchase.number}`} onClose={close}>
      <h2 className="text-2xl font-semibold tracking-tight">Desfazer a compra {purchase.number}?</h2>
      <p className="mt-2">
        {countCards(count)} {count === 1 ? "sai" : "saem"} do estoque, e o custo volta ao que era antes, menos o que
        você mudou depois. Vendas entregues não mudam. A compra continua no histórico, como desfeita.
      </p>
      {error && (
        <p role="alert" className="panel-danger mt-4">
          {error}
        </p>
      )}
      <div className="mt-7 flex flex-wrap gap-2">
        <button type="button" onClick={close} aria-disabled={saving} className="btn-primary">
          Manter a compra
        </button>
        <button type="button" onClick={confirm} aria-disabled={saving} className="btn-secondary text-danger">
          {saving ? "Desfazendo" : "Desfazer compra"}
        </button>
      </div>
    </Dialog>
  );
}
