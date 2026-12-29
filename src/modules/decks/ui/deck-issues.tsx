import Link from "next/link";
import { COPY_LIMIT, DECK_SIZE, type Deck, type DeckSummary } from "../domain/deck";

const names = (cards: { name: string }[]) => cards.map((card) => card.name).join(", ");

/** Frases curtas sobre o que falta resolver. */
export function describeIssues(deck: Pick<Deck, "pendingLines">, summary: DeckSummary) {
  return [
    summary.size !== DECK_SIZE && `Tem ${summary.size} de ${DECK_SIZE} cartas.`,
    deck.pendingLines.length > 0 && `Linhas da lista sem carta definida: ${deck.pendingLines.join("; ")}.`,
    summary.missingCost.length > 0 && `Falta o custo de ${names(summary.missingCost)}.`,
    summary.outOfRotation.length > 0 && `Fora da rotação: ${names(summary.outOfRotation)}.`,
    summary.overLimit.length > 0 && `Mais de ${COPY_LIMIT} cópias de ${names(summary.overLimit)}.`,
  ].filter((text) => text !== false);
}

/** `editHref` só fora do editor: leva a quem resolve as linhas pendentes. */
export function DeckIssues({ deck, summary, editHref }: { deck: Pick<Deck, "pendingLines">; summary: DeckSummary; editHref?: string }) {
  const issues = describeIssues(deck, summary);
  if (issues.length === 0) return null;
  return (
    <div className="panel-warning">
      <h2 className="font-semibold">Confira antes de vender</h2>
      <ul className="mt-1 list-disc pl-5">
        {issues.map((issue) => (
          <li key={issue}>{issue}</li>
        ))}
      </ul>
      {summary.missingCost.length > 0 && (
        <Link href="/cartas?situacao=sem-custo" className="text-link inline-flex min-h-11 items-center font-semibold">
          Preencher custos
        </Link>
      )}
      {editHref && deck.pendingLines.length > 0 && (
        <Link href={editHref} className="text-link ml-4 inline-flex min-h-11 items-center font-semibold first-of-type:ml-0">
          Definir cartas
        </Link>
      )}
    </div>
  );
}
