import Link from "next/link";
import { printName } from "@/modules/catalog/domain/card";
import { useWorkspace } from "@/modules/workspace/store";
import type { DeckCard } from "@/modules/decks/domain/deck";

type LeftoversNoticeProps = {
  leftovers: readonly DeckCard[];
  errors: ReadonlyMap<string, string>;
  onRemoved: (leftover: DeckCard) => void;
};

/** Cartas já separadas que a lista não pede mais: precisam sair do deck. */
export function LeftoversNotice({ leftovers, errors, onRemoved }: LeftoversNoticeProps) {
  const { cardIndex } = useWorkspace();
  if (leftovers.length === 0) return null;
  return (
    <div className="panel-warning">
      <h2 className="text-lg font-semibold">A lista mudou, e sobraram cartas separadas</h2>
      <p className="mt-1">Tire deste deck:</p>
      <ul>
        {leftovers.map((leftover) => {
          const { cardId, quantity } = leftover;
          const card = cardIndex.get(cardId);
          const name = card ? printName(card) : cardId;
          const error = errors.get(cardId);
          return (
            <li key={cardId} className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="font-semibold">{quantity}</strong> {name}
              </span>
              <button type="button" onClick={() => onRemoved(leftover)} className="btn-secondary min-h-12 text-ink">
                Já tirei<span className="sr-only"> {name}</span>
              </button>
              {error && (
                <span role="alert" className="w-full text-sm text-danger">
                  {error}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Linhas da lista que ainda não dizem qual é a carta. */
export function PendingNotice({ lines, editHref }: { lines: readonly string[]; editHref: string }) {
  if (lines.length === 0) return null;
  return (
    <div className="panel-warning">
      <h2 className="text-lg font-semibold">
        {lines.length === 1 ? "1 linha sem carta definida" : `${lines.length} linhas sem carta definida`}
      </h2>
      <ul className="mt-1 break-words">
        {lines.map((line, position) => (
          <li key={position}>{line}</li>
        ))}
      </ul>
      <p className="mt-1">O deck só fica completo depois que você escolher a carta.</p>
      <Link href={editHref} className="btn-secondary mt-3 min-h-12 text-ink">
        Definir cartas
      </Link>
    </div>
  );
}
