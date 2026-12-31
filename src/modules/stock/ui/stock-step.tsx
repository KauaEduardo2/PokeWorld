"use client";

import { useEffect, useId, useRef, useState } from "react";
import { printName, type Card } from "@/modules/catalog/domain/card";
import { MAX_STOCK } from "../domain/stock";
import type { Stock } from "./use-stock";

const button = "cursor-pointer text-xl leading-none transition-colors hover:bg-neutral-soft aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";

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
    const typed = draft.trim();
    if (!/^\d{1,4}$/.test(typed)) {
      setInvalid(true);
      return;
    }
    setDraft(null);
    setInvalid(false);
    stock.change(card.id, Number(typed) - quantity, Number(typed));
  }

  function step(delta: 1 | -1) {
    if (quantity + delta < 0 || quantity + delta > MAX_STOCK) return;
    setDraft(null);
    setInvalid(false);
    stock.change(card.id, delta);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSpoken(`${name}: ${quantity + delta}`), 700);
  }

  return (
    <div>
      <div role="group" aria-label={`Cópias de ${name}`} className="grid h-11 grid-cols-[44px_minmax(0,1fr)_44px] overflow-hidden rounded-full border-[1.5px] border-control bg-white *:-outline-offset-3 *:focus-visible:rounded-full">
        <button type="button" aria-label={`Tirar uma cópia de ${name}`} aria-disabled={quantity === 0} onClick={() => step(-1)} className={button}>
          <span aria-hidden="true">−</span>
        </button>
        <input
          value={draft ?? quantity}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={(event) => event.target.select()}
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
          inputMode="numeric"
          autoComplete="off"
          aria-label={`Quantidade de ${name}`}
          aria-invalid={invalid || undefined}
          aria-describedby={message ? messageId : undefined}
          className="min-w-0 bg-transparent text-center text-lg font-bold tabular-nums"
        />
        <button type="button" aria-label={`Somar uma cópia de ${name}`} aria-disabled={quantity === MAX_STOCK} onClick={() => step(1)} className={button}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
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
