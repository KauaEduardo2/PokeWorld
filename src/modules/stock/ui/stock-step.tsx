"use client";

import { useEffect, useId, useRef, useState } from "react";
import { printName, type Card } from "@/modules/catalog/domain/card";
import { MAX_STOCK, readQuantity } from "../domain/stock";
import { StepField } from "./step-field";
import type { Stock } from "./use-stock";

/** Cópias de uma carta: somar, tirar ou digitar a contagem, que grava ao sair do campo ou com Enter; Esc desfaz. */
export function StockStep({ card, stock }: { card: Card; stock: Stock }) {
  const messageId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  /** Lido em voz alta quando os cliques param; quem vê já tem o número. */
  const [spoken, setSpoken] = useState("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const quantity = stock.quantityOf(card.id);
  const name = printName(card);
  const message = invalid ? `Digite um número de 0 a ${MAX_STOCK}.` : stock.errors.get(card.id);

  function commit() {
    if (draft === null) return;
    const typed = readQuantity(draft);
    if (typed === null) {
      setInvalid(true);
      return;
    }
    setDraft(null);
    setInvalid(false);
    stock.change(card.id, typed - quantity, typed);
  }

  function step(delta: 1 | -1) {
    setDraft(null);
    setInvalid(false);
    stock.change(card.id, delta);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSpoken(`${name}: ${quantity + delta}`), 700);
  }

  return (
    <div>
      <StepField
        label={`Cópias de ${name}`}
        lessLabel={`Tirar uma cópia de ${name}`}
        moreLabel={`Somar uma cópia de ${name}`}
        quantity={quantity}
        min={0}
        onStep={step}
        input={{
          value: draft ?? quantity,
          onChange: (event) => setDraft(event.target.value),
          onBlur: commit,
          onKeyDown: (event) => {
            if (event.key === "Enter") commit();
            if (event.key === "Escape" && draft !== null) {
              // Desfaz o texto sem fechar a janela em volta.
              event.preventDefault();
              setDraft(null);
              setInvalid(false);
            }
          },
          "aria-label": `Quantidade de ${name}`,
          "aria-invalid": invalid || undefined,
          "aria-describedby": message ? messageId : undefined,
        }}
      />
      <p role="status" className="sr-only">
        {spoken}
      </p>
      {message && (
        <p id={messageId} role="alert" className="mt-1.5 text-sm text-danger">
          {message}
        </p>
      )}
    </div>
  );
}
