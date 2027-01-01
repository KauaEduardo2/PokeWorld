"use client";

import { useEffect, useId, useRef, useState } from "react";
import { printName, type Card } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import type { ImportedLine } from "@/modules/decks/domain/import-list";
import { useWorkspace } from "@/modules/workspace/store";
import { readStockList } from "../domain/read-stock";
import { PasteDialog } from "./paste-dialog";
import type { Stock } from "@/modules/workspace/use-stock";

type Added = ReadonlyMap<string, number>;
/** Uma lista colada pode somar centenas de cartas: a faixa mostra só as últimas. */
const SHOWN_ADDED = 20;

/** Entrada rápida, com a carta na mão: digitar, Enter, próxima. O foco não sai do campo. */
export function AddCards({ stock, focused }: { stock: Stock; focused: boolean }) {
  const { listIndex, cardIndex } = useWorkspace();
  const messageId = useId();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focused) field.current?.focus();
  }, [focused]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [doubt, setDoubt] = useState<ImportedLine | null>(null);
  /** O que entrou desde que a tela abriu, da última para a primeira. */
  const [added, setAdded] = useState<Added>(new Map());
  const [last, setLast] = useState<{ card: Card; quantity: number } | null>(null);
  const [pasting, setPasting] = useState(false);

  const keep = (cards: readonly { cardId: string; quantity: number }[]) =>
    setAdded((current) => {
      const next = new Map(current);
      for (const { cardId, quantity } of cards) {
        next.delete(cardId);
        next.set(cardId, (current.get(cardId) ?? 0) + quantity);
      }
      return next;
    });

  async function add(cardId: string, quantity: number, typed: string) {
    setText("");
    setDoubt(null);
    setError(null);
    field.current?.focus();
    const failure = await stock.add("manual", [{ cardId, quantity }]);
    if (failure !== null) {
      setError(failure);
      setText((current) => current || typed); // sem apagar a próxima, se já começou
      return;
    }
    keep([{ cardId, quantity }]);
    setLast({ card: cardIndex.get(cardId)!, quantity });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const [line] = readStockList(text, listIndex);
    if (line?.cardId) {
      void add(line.cardId, line.quantity, text);
      return;
    }
    setDoubt(line?.options.length ? line : null);
    setError(line?.reason ?? "Digite a sigla e o número da carta, como TWM 128.");
    field.current?.focus();
  }

  return (
    <>
      <form onSubmit={submit} noValidate className="mb-6 rounded-3xl bg-sky/45 p-5 transition-colors duration-500">
        <label htmlFor={`${messageId}-field`} className="mb-2 block font-semibold">
          Sigla e número da carta, com a quantidade se quiser
        </label>
        <div className="flex flex-wrap gap-2.5">
          <input
            ref={field}
            id={`${messageId}-field`}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setDoubt(null);
              setError(null);
            }}
            placeholder="4 TWM 128"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={120}
            aria-invalid={error !== null || undefined}
            aria-describedby={messageId}
            className="field min-h-13 min-w-52 flex-1 text-xl"
          />
          <button type="submit" className="btn-primary min-h-13">
            Somar
          </button>
          <button type="button" onClick={() => setPasting(true)} className="btn-secondary min-h-13">
            Colar uma lista
          </button>
        </div>
        <div id={messageId} className="mt-2.5 min-h-6">
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <p role="status">
            {error
              ? ""
              : last
                ? `${last.quantity === 1 ? "Entrou 1" : `Entraram ${last.quantity}`} ${printName(last.card)}. Agora você tem ${stock.quantityOf(last.card.id)}.`
                : "Está no rodapé da carta. Também dá para procurar abaixo e usar o +."}
          </p>
        </div>
        {doubt && (
          <ul className="mt-3 flex flex-wrap gap-3" aria-label="Versões desta carta">
            {doubt.options.map((id) => {
              const card = cardIndex.get(id);
              return (
                card && (
                  <li key={id} className="w-24">
                    <button
                      type="button"
                      onClick={() => void add(id, doubt.quantity, text)}
                      className="w-full cursor-pointer rounded-lg text-center text-sm"
                    >
                      <CardImage card={card} className="shadow-md" />
                      <span className="mt-1 block">
                        <span className="sr-only">
                          Somar {doubt.quantity} {card.name}{" "}
                        </span>
                        {card.setCode} {card.number}
                      </span>
                    </button>
                  </li>
                )
              );
            })}
          </ul>
        )}
        <AddedStrip added={added} />
      </form>
      {pasting && <PasteDialog stock={stock} onClose={() => setPasting(false)} onAdded={keep} />}
    </>
  );
}

/** O que acabou de entrar, para conferir de relance. */
function AddedStrip({ added }: { added: Added }) {
  const { cardIndex } = useWorkspace();
  if (added.size === 0) return null;
  return (
    <ul className="mt-3 flex gap-2.5 overflow-x-auto p-1 pb-2" aria-label="Somadas agora" tabIndex={0}>
      {[...added]
        .reverse()
        .slice(0, SHOWN_ADDED)
        .map(([id, quantity]) => {
          const card = cardIndex.get(id);
          return (
            card && (
              <li key={id} className="relative w-15 shrink-0">
                <CardImage card={card} className="shadow-md" />
                <span className="sr-only">{printName(card)}: </span>
                <span className="absolute -right-1 -bottom-1 rounded-full bg-ink px-1.5 text-xs font-bold text-white tabular-nums">
                  +{quantity}
                </span>
              </li>
            )
          );
        })}
    </ul>
  );
}
