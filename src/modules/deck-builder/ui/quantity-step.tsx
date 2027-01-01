import { useRef } from "react";
import { printName, type Card } from "@/modules/catalog/domain/card";
import { ACE_SPEC_LIMIT, COPY_LIMIT, DECK_SIZE } from "@/modules/decks/domain/deck";
import type { AddBlock } from "@/modules/decks/domain/deck-rules";

export const blockTexts: Record<AddBlock, string> = {
  copies: `Já tem ${COPY_LIMIT} cópias`,
  "ace-spec": `Só cabe ${ACE_SPEC_LIMIT} ACE SPEC`,
  size: `Já tem ${DECK_SIZE} cópias`,
};

type QuantityStepProps = {
  card: Card;
  quantity: number;
  block: AddBlock | null;
  onAdd: () => void;
  onRemove: (button: HTMLElement) => void;
  large?: boolean;
};

const button =
  "relative grid cursor-pointer place-items-center rounded-full leading-none font-medium transition-colors not-aria-disabled:hover:bg-current/15 after:absolute after:-inset-x-1 after:-inset-y-2 aria-disabled:cursor-default aria-disabled:opacity-45";

/** Controle de cópias, sobre a borda de baixo da carta. No limite, o "+" continua ali e explica o motivo. */
export function QuantityStep({ card, quantity, block, onAdd, onRemove, large = false }: QuantityStepProps) {
  const plus = useRef<HTMLButtonElement>(null);
  const size = large ? "size-11 text-2xl" : "size-7.5 text-lg";
  const tone = quantity > 0 ? "bg-ink text-white ring-2 ring-paper" : "bg-white text-ink ring-1 ring-line";
  const name = printName(card);
  return (
    <div className={`flex w-max items-center rounded-full p-0.5 shadow-md ${tone}`}>
      {quantity > 0 && (
        <>
          <button
            type="button"
            data-remove
            aria-label={`Tirar uma cópia de ${name}`}
            className={`${button} ${size}`}
            onClick={(event) => {
              if (quantity === 1) plus.current?.focus(); // este botão some
              onRemove(event.currentTarget);
            }}
          >
            <span aria-hidden="true">−</span>
          </button>
          {/* A chave refaz o salto do número a cada mudança. */}
          <span
            key={quantity}
            className={`animate-[bump_0.28s] text-center font-bold tabular-nums ${large ? "min-w-9 text-xl" : "min-w-4.5"}`}
          >
            <span className="sr-only">No deck: </span>
            {quantity}
          </span>
        </>
      )}
      <button
        ref={plus}
        type="button"
        aria-label={`Adicionar uma cópia de ${name}${block ? `. ${blockTexts[block]}` : ""}`}
        aria-disabled={block !== null}
        className={`${button} ${size}`}
        onClick={onAdd}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
