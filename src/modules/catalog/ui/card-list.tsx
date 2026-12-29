import { formatCents } from "@/shared/money";
import { categories, categoryLabels, type Card } from "../domain/card";
import { CardImage } from "./card-image";

export type CardLine = { card: Card; quantity: number; unitCostCents: number | null };

/** Cartas agrupadas por categoria, com quantidade e custo por unidade. */
export function CardList({ lines, isFlagged }: { lines: readonly CardLine[]; isFlagged?: (card: Card) => boolean }) {
  return (
    <div className="space-y-9">
      {categories.map((category) => {
        const group = lines.filter(({ card }) => card.category === category);
        if (group.length === 0) return null;
        return (
          <section key={category}>
            <h3 className="mb-4 font-semibold">
              {categoryLabels[category]}{" "}
              <span className="font-normal text-ink-soft">{group.reduce((sum, line) => sum + line.quantity, 0)}</span>
            </h3>
            <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
              {group.map(({ card, quantity, unitCostCents }) => (
                <li key={card.id}>
                  <div className="relative">
                    <CardImage card={card} className="shadow-md" />
                    <span className="absolute right-1.5 bottom-1.5 grid size-7 place-items-center rounded-full bg-ink text-sm font-semibold text-white tabular-nums ring-2 ring-paper">
                      <span className="sr-only">Quantidade: </span>
                      {quantity}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-tight font-semibold">{card.name}</p>
                  {unitCostCents === null ? (
                    <p className="text-sm text-danger">Falta o custo</p>
                  ) : (
                    <p className="text-sm text-ink-soft tabular-nums">{formatCents(unitCostCents)}</p>
                  )}
                  {isFlagged?.(card) && <p className="text-sm text-danger">Fora da rotação</p>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
