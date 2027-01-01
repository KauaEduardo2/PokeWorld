"use client";

import { useEffect, useState } from "react";
import { printName } from "@/modules/catalog/domain/card";
import type { DeckCard } from "@/modules/decks/domain/deck";
import { shortfall } from "@/modules/stock/domain/stock";
import { stockOfAction, takenBySaleAction } from "@/modules/stock/server/actions";
import { send, useWorkspace } from "@/modules/workspace/store";
import { missingCards } from "@/shared/text";

type StockOptionProps = { checked: boolean; onChange: (checked: boolean) => void; children: React.ReactNode };

const StockOption = ({ checked, onChange, children }: StockOptionProps) => (
  <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 font-medium">
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="size-5 shrink-0 accent-ink"
    />
    {children}
  </label>
);

type TakeFromStockProps = { cards: readonly DeckCard[]; checked: boolean; onChange: (checked: boolean) => void };

/** Na entrega: tirar as cartas do estoque, com o que falta à vista. Faltar não impede de entregar. */
export function TakeFromStock({ cards, checked, onChange }: TakeFromStockProps) {
  const { cardIndex } = useWorkspace();
  const [owned, setOwned] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    void send(stockOfAction(cards.map((card) => card.cardId))).then((result) => {
      if (!current) return;
      if (result.ok) setOwned(result.value);
      else setError(result.error);
    });
    return () => {
      current = false;
    };
  }, [cards]);

  const missing = owned === null ? [] : shortfall(cards, owned);
  const missingCopies = missing.reduce((sum, line) => sum + line.missing, 0);

  return (
    <>
      <StockOption checked={checked} onChange={onChange}>
        Tirar as cartas do estoque
      </StockOption>
      {error && (
        <p role="alert" className="text-sm text-danger">
          Não consegui conferir o estoque. {error}
        </p>
      )}
      {checked && missing.length > 0 && (
        <div className="panel-warning mt-2">
          <p>{missingCards(missingCopies)} no estoque. Sai só o que houver.</p>
          <details>
            <summary className="min-h-11 cursor-pointer content-center font-semibold">Ver o que falta</summary>
            <ul>
              {missing.map((line) => {
                const card = cardIndex.get(line.cardId);
                return (
                  <li key={line.cardId}>
                    {line.missing} {card ? printName(card) : line.cardId}
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
      )}
    </>
  );
}

/** Quantas cópias a entrega de uma venda tirou do estoque. Só consulta se ela foi `delivered`. */
export function useTakenBySale(saleId: number, delivered: boolean) {
  const [taken, setTaken] = useState<number | null>(delivered ? null : 0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!delivered) return;
    let current = true;
    void send(takenBySaleAction(saleId)).then((result) => {
      if (!current) return;
      if (result.ok) setTaken(result.value);
      else setError(result.error);
    });
    return () => {
      current = false;
    };
  }, [saleId, delivered]);

  return { taken: taken ?? 0, error, loading: taken === null && error === null };
}

type ReturnToStockProps = Omit<StockOptionProps, "children"> &
  Pick<ReturnType<typeof useTakenBySale>, "taken" | "error">;

/** Ao cancelar uma venda entregue: as cartas só voltam ao estoque se a pessoa disser que voltaram. */
export function ReturnToStock({ taken, error, checked, onChange }: ReturnToStockProps) {
  if (error)
    return (
      <p role="alert" className="mt-4 text-sm text-danger">
        Não consegui conferir o estoque. Se cancelar agora, nenhuma carta volta para ele. {error}
      </p>
    );
  if (taken === 0) return null;
  return (
    <StockOption checked={checked} onChange={onChange}>
      {taken === 1 ? "A carta voltou: devolver 1 ao estoque" : `As cartas voltaram: devolver ${taken} ao estoque`}
    </StockOption>
  );
}
