import { useState } from "react";
import type { Card } from "@/modules/catalog/domain/card";
import { CardBack } from "./card-back";
import { FlipCard } from "./hand-card";
import styles from "./hand-dialog.module.css";

/** As cartas de prêmio, viradas até a pessoa pedir para ver. */
export function HandPrizes({
  cards,
  onZoom,
  className,
}: {
  cards: readonly Card[];
  onZoom: (card: Card) => void;
  className: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <section className={`border-t border-line pt-3 ${className}`}>
      <div className="flex min-h-11 items-center justify-between">
        <h3 className="font-semibold">{cards.length} cartas de prêmio</h3>
        <button type="button" onClick={() => setIsOpen(!isOpen)} className="text-link min-h-11 font-semibold">
          {isOpen ? "Esconder prêmios" : "Ver prêmios"}
        </button>
      </div>
      <ul aria-label="Prêmios" className="grid grid-cols-6 gap-2">
        {cards.map((card, place) =>
          isOpen ? (
            <li
              key={place}
              style={{ "--place": place } as React.CSSProperties}
              className={`${styles.card} ${styles.prize}`}
            >
              <FlipCard card={card} onZoom={onZoom} />
            </li>
          ) : (
            <li key={place}>
              <span className="sr-only">Carta virada</span>
              <CardBack />
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
