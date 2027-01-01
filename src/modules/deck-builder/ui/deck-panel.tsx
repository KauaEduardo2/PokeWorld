import { useRef } from "react";
import { categories, categoryLabels, printName, type Card, type CardCategory } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { tabClass } from "@/modules/catalog/ui/category-tabs";
import { COPY_LIMIT } from "@/modules/decks/domain/deck";
import type { AddBlock } from "@/modules/decks/domain/deck-rules";
import { arrangeLines, type DraftLine } from "../domain/builder";
import { QuantityStep } from "./quantity-step";

/** Cartas sobrepostas, uma por cópia, até o limite de cópias. */
const pile = (quantity: number) =>
  Array.from({ length: Math.min(quantity, COPY_LIMIT) - 1 }, (_, copy) => {
    const shift = (copy + 1) * 3;
    return `${shift}px ${-shift}px 0 -1px #fff, ${shift}px ${-shift}px 0 0 #aab1bd`;
  })
    .concat("0 6px 14px -6px #16181d50")
    .join(", ");

/** Linha sem carta. `seekable`: o texto traz um nome que dá para procurar no catálogo. */
export type PendingLine = { text: string; seekable: boolean; drop: () => void };

type DeckPanelProps = {
  lines: readonly DraftLine[];
  pending: readonly PendingLine[];
  onSeek: (pendingLine: string) => void;
  tab: CardCategory;
  onTab: (category: CardCategory) => void;
  blockOf: (card: Card) => AddBlock | null;
  onChange: (card: Card, by: 1 | -1) => void;
  onZoom: (card: Card) => void;
  onImport: () => void;
};

/** Cartas do deck, separadas por categoria, com rolagem própria. */
export function DeckPanel({ lines, pending, onSeek, tab, onTab, blockOf, onChange, onZoom, onImport }: DeckPanelProps) {
  const area = useRef<HTMLDivElement>(null);
  const shown = arrangeLines(lines.filter(({ card }) => card.category === tab));
  const countOf = (category: CardCategory) =>
    lines.reduce((sum, { card, quantity }) => sum + (card.category === category ? quantity : 0), 0);

  /** A carta vai sair da lista e levar o botão junto: o foco passa para a vizinha. */
  function keepFocus(button: HTMLElement) {
    const item = button.closest("li");
    const next = item?.nextElementSibling ?? item?.previousElementSibling;
    (next?.querySelector<HTMLElement>("button[data-remove]") ?? area.current)?.focus();
  }

  return (
    <>
      <div
        role="group"
        aria-label="Categoria do deck"
        className="flex shrink-0 gap-1 border-b border-line px-2.5 py-1.5 lg:p-2.5"
      >
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={tab === category}
            onClick={() => onTab(category)}
            className={`${tabClass} flex-1 px-1.5`}
          >
            {categoryLabels[category]} <span className="font-semibold tabular-nums">{countOf(category)}</span>
          </button>
        ))}
      </div>
      <div
        ref={area}
        id="deck"
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 pb-[calc(var(--sheet)+20px)] max-lg:scroll-pb-[calc(var(--sheet)+20px)] outline-none [scrollbar-width:thin] lg:p-4 lg:pb-6"
      >
        {pending.length > 0 && (
          <section className="panel-warning mb-4 px-4 py-3">
            <h2 className="font-semibold">
              {pending.length === 1 ? "1 linha sem carta válida" : `${pending.length} linhas sem carta válida`}
            </h2>
            <ul>
              {pending.map(({ text, seekable, drop }, position) => (
                <li key={`${position}-${text}`} className="flex flex-wrap items-center gap-x-3">
                  <span className="min-w-0 flex-1 break-words">{text}</span>
                  {seekable && (
                    <button type="button" onClick={() => onSeek(text)} className="text-link min-h-11 font-semibold">
                      Procurar<span className="sr-only"> {text}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      area.current?.focus();
                      drop();
                    }}
                    className="text-link min-h-11 font-semibold"
                  >
                    Remover<span className="sr-only"> {text}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {shown.length === 0 ? (
          <div className="px-4 py-8 text-center text-ink-soft lg:py-12">
            <h2 className="text-lg font-semibold text-ink">Nenhuma carta de {categoryLabels[tab]}</h2>
            <p className="mt-1">Toque em uma carta do catálogo para colocá-la aqui.</p>
            {lines.length === 0 && pending.length === 0 && (
              <button type="button" onClick={onImport} className="btn-secondary mt-4 text-ink">
                Importar uma lista
              </button>
            )}
          </div>
        ) : (
          <ul
            aria-label={`Cartas de ${categoryLabels[tab]} no deck`}
            className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-3 lg:gap-x-4"
          >
            {shown.map(({ card, quantity }) => (
              <li key={card.id} className="relative pt-1 pr-1 pb-4">
                <button
                  type="button"
                  aria-label={`Ampliar ${printName(card)}`}
                  onClick={() => onZoom(card)}
                  style={{ boxShadow: pile(quantity) }}
                  className="block w-full cursor-zoom-in rounded-[4.6%/3.4%] transition-[transform,box-shadow] duration-200 hover:-translate-y-1"
                >
                  <CardImage card={card} className="bg-neutral-soft" />
                </button>
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
                  <QuantityStep
                    card={card}
                    quantity={quantity}
                    block={blockOf(card)}
                    onAdd={() => onChange(card, 1)}
                    onRemove={(button) => {
                      if (quantity === 1) keepFocus(button);
                      onChange(card, -1);
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
