"use client";

import { useId, useState } from "react";
import { centsToInput, parseReais } from "@/shared/money";

/** Custo digitado direto na lista. Vale ao sair do campo ou apertar Enter; Esc desfaz. */
export function CostInput({ cardName, costCents, onSave }: { cardName: string; costCents: number | null; onSave: (costCents: number | null) => void }) {
  const errorId = useId();
  /** Texto ainda não salvo; null quando o campo mostra o valor atual. */
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  function commit() {
    if (draft === null) return;
    const parsed = draft.trim() === "" ? null : parseReais(draft);
    if (parsed === null && draft.trim() !== "") {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setDraft(null);
    if (parsed !== costCents) onSave(parsed);
  }

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <span className="text-sm text-ink-soft" aria-hidden="true">
          R$
        </span>
        <input
          value={draft ?? centsToInput(costCents)}
          onChange={(event) => setDraft(event.target.value)}
          inputMode="decimal"
          placeholder="Falta"
          aria-label={`Custo de ${cardName}, em reais`}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            if (event.key === "Escape" && draft !== null) {
              // Desfaz o texto sem fechar a janela em volta.
              event.preventDefault();
              setDraft(null);
              setInvalid(false);
            }
          }}
          className={`field w-full min-w-0 tabular-nums placeholder:text-danger ${costCents === null ? "border-danger" : ""}`}
        />
      </div>
      {invalid && (
        <p id={errorId} role="alert" className="mt-1 text-sm text-danger">
          Use o formato 12,50.
        </p>
      )}
    </div>
  );
}
