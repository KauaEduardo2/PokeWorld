import { useDeferredValue, useMemo, useRef } from "react";
import {
  categoryLabels,
  energyTypeLabels,
  printName,
  trainerTypeLabels,
  type Card,
} from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { CategoryTabs } from "@/modules/catalog/ui/category-tabs";
import { EnergySymbol } from "@/modules/catalog/ui/energy-symbol";
import type { AddBlock } from "@/modules/decks/domain/deck-rules";
import { ResultCount } from "@/shared/ui/filters";
import { EmptyState } from "@/shared/ui/page";
import { Select } from "@/shared/ui/select";
import { filterLibrary, inCategory, noFilters, orders, type LibraryFilters } from "../domain/builder";
import styles from "./deck-builder.module.css";
import { LibraryGrid, type LibraryGridHandle } from "./library-grid";
import { blockTexts, QuantityStep } from "./quantity-step";

const chipClass = "btn-secondary shrink-0 px-4 font-medium";

const stages = [
  ["basic", "Básico"],
  ["stage1", "Estágio 1"],
  ["stage2", "Estágio 2"],
] as const;
const kinds = {
  trainer: [...Object.entries(trainerTypeLabels), ["ace-spec", "ACE SPEC"]],
  energy: [
    ["basic", "Básica"],
    ["special", "Especial"],
    ["ace-spec", "ACE SPEC"],
  ],
} as const;

type LibraryProps = {
  library: readonly Card[];
  sets: readonly (readonly [string, string])[];
  filters: LibraryFilters;
  onFilter: (changes: Partial<LibraryFilters>) => void;
  onSearchFocus: () => void;
  quantityOf: (card: Card) => number;
  blockOf: (card: Card) => AddBlock | null;
  onChange: (card: Card, by: 1 | -1, image?: Element | null) => void;
  onZoom: (card: Card) => void;
  gridRef: React.Ref<LibraryGridHandle>;
  scroller: React.RefObject<HTMLDivElement | null>;
};

/** Catálogo: categorias, busca, filtros e as cartas, com rolagem própria. */
export function Library({
  library,
  sets,
  filters,
  onFilter,
  onSearchFocus,
  quantityOf,
  blockOf,
  onChange,
  onZoom,
  gridRef,
  scroller,
}: LibraryProps) {
  const search = useRef<HTMLInputElement>(null);
  // A digitação não espera a lista: são milhares de cartas.
  const settled = useDeferredValue(filters);
  const found = useMemo(() => filterLibrary(library, settled), [library, settled]);
  const { category, energyType, stage, kind } = filters;

  function clear() {
    onFilter({ ...noFilters, category, order: filters.order });
    search.current?.focus(); // o botão some com os filtros
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 pb-2 lg:px-2 lg:pb-3">
        <CategoryTabs
          label="Categoria do catálogo"
          value={category}
          onChange={(key) => onFilter(inCategory(key))}
          className="max-lg:group-data-[snap=half]:hidden"
        />
        <div className="relative min-w-52 flex-1">
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-ink-soft"
          >
            <circle cx="7" cy="7" r="5" />
            <path d="m11 11 3.5 3.5" />
          </svg>
          <input
            ref={search}
            type="search"
            aria-label="Buscar por nome, sigla ou número"
            placeholder="Nome, sigla ou número"
            autoComplete="off"
            value={filters.search}
            onChange={(event) => onFilter({ search: event.target.value })}
            onFocus={onSearchFocus}
            className="field w-full pl-10"
          />
        </div>
      </div>

      <div className="flex min-h-15 shrink-0 items-center gap-1 overflow-x-auto px-3 pb-1.5 [scrollbar-width:none] lg:px-1.5">
        {(category === "" || category === "pokemon") && (
          <div role="group" aria-label="Tipo de energia" className="flex">
            {Object.entries(energyTypeLabels).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-label={label}
                title={label}
                aria-pressed={energyType === key}
                onClick={() => onFilter({ energyType: energyType === key ? "" : key })}
                className="group/type grid h-13 w-12 shrink-0 cursor-pointer place-items-center rounded-full"
              >
                <EnergySymbol
                  type={key}
                  size={38}
                  className={`shadow-md transition-[transform,opacity,filter,box-shadow] duration-200 group-hover/type:-translate-y-0.5 group-hover/type:scale-110 group-aria-pressed/type:ring-2 group-aria-pressed/type:ring-ink group-aria-pressed/type:ring-offset-3 ${energyType && energyType !== key ? "opacity-45 saturate-50" : ""}`}
                />
              </button>
            ))}
          </div>
        )}
        {category === "pokemon" && (
          <div role="group" aria-label="Estágio" className="flex gap-1.5 pl-2">
            {stages.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={stage === key}
                onClick={() => onFilter({ stage: stage === key ? "" : key })}
                className={chipClass}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {(category === "trainer" || category === "energy") && (
          <div role="group" aria-label={`Tipo de ${categoryLabels[category]}`} className="flex gap-1.5 px-1">
            {kinds[category].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={kind === key}
                onClick={() => onFilter({ kind: kind === key ? "" : key })}
                className={chipClass}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        ref={scroller}
        tabIndex={-1}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line px-3.5 pt-2 pb-8 [scrollbar-width:thin] lg:px-2"
      >
        <div className="flex items-center gap-2 lg:mb-2">
          <div className="mr-auto">
            <ResultCount count={found.length} one="carta" many="cartas" />
          </div>
          <div className="hidden w-48 lg:block">
            <Select aria-label="Expansão" value={filters.set} options={sets} onChange={(set) => onFilter({ set })} />
          </div>
          <div className="hidden w-52 lg:block">
            <Select
              aria-label="Ordem"
              value={filters.order}
              options={orders}
              onChange={(order) => onFilter({ order: order as LibraryFilters["order"] })}
            />
          </div>
          <a
            href="#deck"
            className="sr-only rounded-full bg-ink px-4 py-2 text-white focus:not-sr-only max-lg:group-data-[snap=full]:hidden"
          >
            Ir para o deck
          </a>
        </div>
        {found.length === 0 && (
          <EmptyState title="Nenhuma carta com esses filtros">
            <button type="button" onClick={clear} className="btn-secondary">
              Limpar filtros
            </button>
          </EmptyState>
        )}
        <LibraryGrid cards={found} scroller={scroller} ref={gridRef}>
          {(card) => (
            <LibraryCard
              card={card}
              quantity={quantityOf(card)}
              block={blockOf(card)}
              onChange={onChange}
              onZoom={onZoom}
            />
          )}
        </LibraryGrid>
      </div>
    </>
  );
}

type LibraryCardProps = Pick<LibraryProps, "onChange" | "onZoom"> & {
  card: Card;
  quantity: number;
  block: AddBlock | null;
};

function LibraryCard({ card, quantity, block, onChange, onZoom }: LibraryCardProps) {
  const face = useRef<HTMLButtonElement>(null);
  const add = () => onChange(card, 1, face.current?.querySelector("img"));
  return (
    <div className="group/card relative pb-4">
      {/* Atalho para mouse e toque; no teclado, quem soma é o "+". */}
      <button
        ref={face}
        type="button"
        tabIndex={-1}
        aria-label={`Colocar ${printName(card)} no deck`}
        onClick={add}
        className={`relative block w-full rounded-[4.6%/3.4%] transition-transform duration-200 ${block ? "cursor-default" : `cursor-pointer hover:-translate-y-1 active:scale-[0.97] ${styles.face}`}`}
      >
        <CardImage card={card} className={`bg-neutral-soft shadow-md ${block ? "opacity-60 saturate-50" : ""}`} />
      </button>
      {block && quantity === 0 && (
        <p
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[8%] bottom-[24%] rounded-xl bg-ink px-1.5 py-1 text-center text-xs leading-tight font-semibold text-white"
        >
          {blockTexts[block]}
        </p>
      )}
      <button
        type="button"
        aria-label={`Ampliar ${printName(card)}`}
        onClick={() => onZoom(card)}
        className="absolute top-1 right-1 grid size-7 cursor-zoom-in place-items-center rounded-full bg-white/95 shadow-md transition-opacity after:absolute after:-inset-1.5 focus-visible:opacity-100 lg:size-8.5 lg:pointer-fine:opacity-0 lg:group-hover/card:opacity-100"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="size-3.5 lg:size-4"
        >
          <path d="M6 2H2v4M10 2h4v4M6 14H2v-4M10 14h4v-4" />
        </svg>
      </button>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
        <QuantityStep card={card} quantity={quantity} block={block} onAdd={add} onRemove={() => onChange(card, -1)} />
      </div>
    </div>
  );
}
