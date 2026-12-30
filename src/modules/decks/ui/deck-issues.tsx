import Link from "next/link";
import { shortList } from "@/shared/text";
import { COPY_LIMIT, DECK_SIZE, type DeckList, type DeckSummary } from "../domain/deck";

const names = (cards: { name: string }[]) => shortList(cards.map((card) => card.name));

/** Frases curtas sobre o que falta resolver. */
function describeIssues(pendingLines: DeckList["pendingLines"], summary: DeckSummary) {
  if (summary.size === 0 && pendingLines.length === 0) return ["A lista de cartas ainda não foi importada."];
  return [
    summary.size !== DECK_SIZE && `Tem ${summary.size} de ${DECK_SIZE} cartas.`,
    pendingLines.length > 0 && `Linhas da lista sem carta definida: ${pendingLines.join("; ")}.`,
    summary.outOfRotation.length > 0 && `Fora da rotação: ${names(summary.outOfRotation)}.`,
    summary.overLimit.length > 0 && `Mais de ${COPY_LIMIT} cópias de ${names(summary.overLimit)}.`,
  ].filter((text) => text !== false);
}

/** Avisos da lista de uma encomenda, com o caminho para resolver cada um. */
export function DeckIssues({ list, summary, editHref }: { list: DeckList; summary: DeckSummary; editHref: string }) {
  const issues = describeIssues(list.pendingLines, summary);
  if (issues.length === 0) return null;
  return (
    <div className="panel-warning">
      <h2 className="font-semibold">Confira antes de entregar</h2>
      <ul className="mt-1 list-disc pl-5">
        {issues.map((issue) => (
          <li key={issue}>{issue}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4">
        {(list.pendingLines.length > 0 || summary.size === 0) && (
          <Link href={editHref} className="text-link inline-flex min-h-11 items-center font-semibold">
            {list.pendingLines.length > 0 ? "Definir cartas" : "Importar lista"}
          </Link>
        )}
      </div>
    </div>
  );
}
