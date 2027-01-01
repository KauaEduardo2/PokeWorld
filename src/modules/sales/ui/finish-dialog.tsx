import { printName } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { countCopies, resolveCards } from "@/modules/decks/domain/deck";
import { useWorkspace } from "@/modules/workspace/store";
import { countCards } from "@/shared/text";
import { Dialog } from "@/shared/ui/dialog";
import type { PickingProgress } from "../domain/picking";

type FinishDialogProps = {
  progress: PickingProgress;
  pendingLines: readonly string[];
  /** Algo a dizer sobre uma carta que falta. */
  detailOf?: (cardId: string) => string;
  saving: boolean;
  onConfirm: () => void;
  onClose: () => void;
  /** O caminho para não concluir ainda. */
  stay: React.ReactNode;
};

/** Antes de concluir um deck incompleto: o que falta, à vista. Avisa, mas não impede. */
export function FinishDialog({
  progress: { missing, remaining, leftovers },
  pendingLines,
  detailOf,
  saving,
  onConfirm,
  onClose,
  stay,
}: FinishDialogProps) {
  const { cardIndex } = useWorkspace();
  const extra = countCopies(leftovers);
  return (
    <Dialog label="Marcar como concluído" onClose={onClose}>
      <h2 className="text-2xl font-semibold tracking-tight">
        {missing > 0
          ? `Falta separar ${countCards(missing)}`
          : `${extra === 1 ? "Sobrou" : "Sobraram"} ${countCards(extra)} no deck`}
      </h2>
      <p className="mt-2 text-ink-soft">
        {missing > 0
          ? "Se concluir assim, a lista de compras deixa de pedir o que falta. Dá para voltar para a montagem depois."
          : "A lista mudou e não pede mais essas cartas. Confira se elas já saíram do deck."}
      </p>
      {missing > 0 && (
        // Rola por dentro: a quantidade e os botões ficam sempre à vista. O foco permite rolar pelo teclado.
        <ul tabIndex={0} aria-label="Cartas que faltam" className="mt-4 max-h-[38vh] overflow-y-auto pr-1">
          {pendingLines.map((line, position) => (
            <li key={position} className="border-t border-line py-3 break-words">
              Sem carta definida: {line}
            </li>
          ))}
          {resolveCards(remaining, cardIndex).map(({ card, quantity }) => {
            const detail = detailOf?.(card.id);
            return (
              <li key={card.id} className="grid grid-cols-[40px_1fr_auto] items-center gap-3 border-t border-line py-2">
                <CardImage card={card} />
                <span className="leading-tight">
                  {printName(card)}
                  {detail && <span className="block text-sm text-ink-soft">{detail}</span>}
                </span>
                <span className="font-semibold tabular-nums">
                  <span className="sr-only">Faltam </span>
                  {quantity}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-6 grid gap-2.5 sm:flex sm:flex-wrap">
        {stay}
        <button type="button" className="btn-secondary min-h-12" aria-disabled={saving} onClick={onConfirm}>
          {saving ? "Salvando" : "Concluir mesmo assim"}
        </button>
      </div>
    </Dialog>
  );
}
