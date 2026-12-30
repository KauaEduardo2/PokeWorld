"use client";

import { useId, useRef, useState } from "react";
import { centsToInput, parseReais } from "@/shared/money";
import type { Card } from "../domain/card";

type CostInputProps = {
  card: Card;
  /** Vazio (`null`) volta ao custo padrão. Devolve o motivo quando não consegue gravar. */
  onSave: (costCents: number | null) => Promise<string | null>;
};

/** Custo digitado direto na lista. Grava ao sair do campo ou apertar Enter; Esc desfaz; apagar volta ao padrão. */
export function CostInput({ card, onSave }: CostInputProps) {
  const noteId = useId();
  /** Texto ainda não gravado; null quando o campo mostra o valor atual. */
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Texto a caminho do servidor: Enter seguido de sair do campo não pode gravar duas vezes. */
  const sending = useRef<string | null>(null);

  async function commit() {
    if (draft === null || sending.current === draft) return;
    const parsed = draft.trim() === "" ? null : parseReais(draft);
    if (parsed === null && draft.trim() !== "") {
      setError("Use o formato 12,50.");
      return;
    }
    let failure: string | null = null;
    const unchanged = parsed === null ? card.standardCost : parsed === card.costCents && !card.standardCost;
    if (!unchanged || sending.current !== null) {
      sending.current = draft;
      failure = await onSave(parsed);
      if (sending.current !== draft) return; // outro valor foi enviado depois; vale a resposta dele
      sending.current = null;
    }
    setError(failure);
    // Mantém o que foi digitado se falhou, ou se a pessoa já voltou a digitar.
    if (failure === null) setDraft((current) => (current === draft ? null : current));
  }

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <span className="text-sm text-ink-soft" aria-hidden="true">
          R$
        </span>
        <input
          value={draft ?? centsToInput(card.costCents)}
          onChange={(event) => setDraft(event.target.value)}
          inputMode="decimal"
          aria-label={`Custo de ${card.name}, em reais`}
          aria-invalid={error !== null || undefined}
          aria-describedby={error !== null || card.standardCost ? noteId : undefined}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") void commit();
            if (event.key === "Escape" && draft !== null) {
              // Desfaz o texto sem fechar a janela em volta.
              event.preventDefault();
              setDraft(null);
              setError(null);
            }
          }}
          className="field w-full min-w-0 tabular-nums"
        />
      </div>
      {error !== null ? (
        <p id={noteId} role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : (
        card.standardCost && (
          <p id={noteId} className="mt-1 text-sm text-ink-soft">
            Custo padrão
          </p>
        )
      )}
    </div>
  );
}
