import type { Card } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { isBasicPokemon, isStarter } from "@/modules/decks/domain/opening-hand";
import { CardBack } from "./card-back";
import styles from "./hand-dialog.module.css";

type FlipCardProps = { card: Card; onZoom: (card: Card) => void; faceDown?: boolean };

/** Carta com frente e verso, que abre ampliada. Virada, não diz qual é. */
export const FlipCard = ({ card, onZoom, faceDown = false }: FlipCardProps) => (
  <button
    type="button"
    aria-label={faceDown ? "Carta virada" : `Ampliar ${card.name}${isBasicPokemon(card) ? ", Pokémon Básico" : ""}`}
    aria-disabled={faceDown}
    onClick={faceDown ? undefined : () => onZoom(card)}
    className={`block w-full rounded-[4.6%/3.4%] transition-transform duration-200 ${faceDown ? "" : "cursor-zoom-in hover:-translate-y-1"}`}
  >
    <span data-flip className={styles.flip}>
      <CardImage card={card} className="bg-neutral-soft" />
      <CardBack className={styles.back} />
    </span>
  </button>
);

/** `note`: o que dizer embaixo da carta que não ajuda a começar o jogo. */
type HandCardProps = FlipCardProps & {
  note?: string;
  className?: string;
  style?: React.CSSProperties;
  "data-hand"?: boolean;
  "data-drawn"?: boolean;
};

/** Carta da mão ou comprada, com a etiqueta das que começam o jogo. */
export function HandCard({ card, onZoom, faceDown, note, className = "", ...item }: HandCardProps) {
  const isBasic = isBasicPokemon(card);
  const label = isBasic ? "Básico" : isStarter(card) ? "Pode começar" : null;
  return (
    <li {...item} className={`relative ${styles.card} ${isBasic ? styles.basic : ""} ${className}`}>
      <FlipCard card={card} onZoom={onZoom} faceDown={faceDown} />
      <p
        className={`mt-1.5 min-h-6 text-center text-[13px] leading-6 text-ink-soft lg:mt-2 lg:text-sm ${faceDown ? "invisible" : ""}`}
      >
        {label ? (
          <span
            className={`rounded-full px-2.5 py-0.5 font-semibold text-warning-ink ${isBasic ? "bg-(--gold)" : "bg-warning-soft"}`}
          >
            {label}
          </span>
        ) : (
          note
        )}
      </p>
    </li>
  );
}
