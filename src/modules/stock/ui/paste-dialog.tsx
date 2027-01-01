"use client";

import { useMemo, useState } from "react";
import { buildImport } from "@/modules/decks/domain/import-list";
import { ImportedRow, ListField } from "@/modules/decks/ui/list-import";
import { useWorkspace } from "@/modules/workspace/store";
import { Dialog } from "@/shared/ui/dialog";
import { readStockList } from "../domain/read-stock";
import { MAX_MOVES, MAX_STOCK, tooManyCopies } from "../domain/stock";
import type { Stock } from "@/modules/workspace/use-stock";

const texts = {
  label: "Cartas para somar",
  hint: "Uma por linha, com sigla e número, como 4 TWM 128. A lista de um deck também serve.",
};

type PasteDialogProps = {
  stock: Stock;
  onClose: () => void;
  onAdded: (cards: readonly { cardId: string; quantity: number }[]) => void;
};

/** Soma ao estoque as cartas de uma lista. Só grava com todas as linhas resolvidas: nenhuma some sem aviso. */
export function PasteDialog({ stock, onClose, onAdded }: PasteDialogProps) {
  const { listIndex } = useWorkspace();
  const [text, setText] = useState("");
  const [choices, setChoices] = useState<Readonly<Record<string, string>>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = useMemo(() => readStockList(text, listIndex), [text, listIndex]);
  const { cards, pendingLines } = buildImport(lines, choices);
  const total = cards.reduce((sum, { quantity }) => sum + quantity, 0);
  const doubtful = lines.filter((line) => line.cardId === null);

  const tooBig =
    cards.length > MAX_MOVES
      ? `São ${cards.length} cartas diferentes. Cole até ${MAX_MOVES} por vez.`
      : cards.some(({ quantity }) => quantity > MAX_STOCK)
        ? tooManyCopies
        : null;
  const problem = tooBig ?? error;
  const ready = total > 0 && pendingLines.length === 0 && tooBig === null;

  function close() {
    if (!saving) onClose();
  }

  async function save() {
    if (saving || !ready) return;
    setSaving(true);
    const failure = await stock.add("list", cards);
    setSaving(false);
    setError(failure);
    if (failure !== null) return;
    onAdded(cards);
    onClose();
  }

  return (
    <Dialog label="Colar uma lista" onClose={close}>
      <h2 className="mb-5 text-2xl font-semibold tracking-tight">Colar uma lista</h2>
      <ListField texts={texts} value={text} onChange={setText} />
      <p role="status" className="mt-4 min-h-6">
        {lines.length > 0 && (
          <>
            <strong className="font-semibold">
              {total === 1 ? "1 carta reconhecida." : `${total} cartas reconhecidas.`}
            </strong>{" "}
            {pendingLines.length > 0 &&
              (pendingLines.length === 1
                ? "Escolha a versão ou apague a linha pendente."
                : `Escolha a versão ou apague as ${pendingLines.length} linhas pendentes.`)}
          </>
        )}
      </p>
      {doubtful.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-y border-line" aria-label="Linhas com dúvida">
          {doubtful.map((line) => (
            <ImportedRow
              key={line.line}
              line={line}
              choice={choices[line.raw]}
              onChoose={(cardId) => setChoices((current) => ({ ...current, [line.raw]: cardId }))}
            />
          ))}
        </ul>
      )}
      {problem && (
        <p role="alert" className="panel-danger mt-4">
          {problem}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={save}
          disabled={!ready}
          aria-disabled={saving}
          className="btn-primary disabled:cursor-not-allowed"
        >
          {saving ? "Salvando" : "Somar ao estoque"}
        </button>
        <button type="button" onClick={close} aria-disabled={saving} className="btn-secondary">
          Cancelar
        </button>
      </div>
    </Dialog>
  );
}
