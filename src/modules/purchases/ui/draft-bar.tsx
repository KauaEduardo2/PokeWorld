import { formatCents } from "@/shared/money";
import { countCards } from "@/shared/text";
import { draftSummary, type Draft } from "../domain/purchase";

/** Resumo das cartas marcadas, preso no topo enquanto a lista rola. */
export function DraftBar({ draft, onClear, onReview }: { draft: Draft; onClear: () => void; onReview: () => void }) {
  const { copies, cents, pending } = draftSummary(draft);
  return (
    <div
      role="region"
      aria-label="Cartas marcadas"
      className="sticky top-2.5 z-10 mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-ink py-3 pr-3.5 pl-5 text-white shadow-xl"
    >
      <p role="status" className="min-w-44 flex-1">
        <strong className="font-semibold tabular-nums">
          {countCards(copies)} {copies === 1 ? "marcada" : "marcadas"}, {formatCents(cents)}
        </strong>
        <span className="block text-sm text-white/80">
          {pending === 0 ? "Todas com quantidade e valor" : `Falta completar ${countCards(pending)}`}
        </span>
      </p>
      <button
        type="button"
        onClick={onClear}
        className="min-h-11 cursor-pointer underline underline-offset-4 focus-visible:outline-white"
      >
        Desmarcar tudo
      </button>
      <button type="button" onClick={onReview} className="btn-secondary text-ink focus-visible:outline-white">
        Conferir compra
      </button>
    </div>
  );
}
