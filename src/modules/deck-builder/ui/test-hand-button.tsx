import { DECK_SIZE } from "@/modules/decks/domain/deck";
import { countCards, missingCards } from "@/shared/text";

/** O que impede o teste, já dito como o que fazer. */
function blockOf(size: number, pending: number) {
  if (pending > 0) return pending === 1 ? "Resolva 1 pendência" : `Resolva ${pending} pendências`;
  const missing = DECK_SIZE - size;
  if (missing > 0) return missingCards(missing);
  if (missing < 0) return `Tire ${countCards(-missing)}`;
  return null;
}

type TestHandButtonProps = { size: number; pending: number; onOpen: () => void; className?: string };

/** Bloqueado, continua focável e mostra o motivo. */
export function TestHandButton({ size, pending, onOpen, className = "" }: TestHandButtonProps) {
  const block = blockOf(size, pending);
  return (
    <button
      type="button"
      aria-disabled={block !== null}
      onClick={block === null ? onOpen : undefined}
      className={`btn-secondary flex-col px-4 leading-tight text-ink aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:bg-neutral-soft aria-disabled:text-neutral-ink ${className}`}
    >
      Testar mão
      {block && (
        <small className="text-xs font-medium">
          <span className="sr-only">: </span>
          {block}
        </small>
      )}
    </button>
  );
}
