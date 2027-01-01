import type { Card } from "../domain/card";
import { CardImage } from "./card-image";

/** Deslocamento das cópias de trás; da quarta em diante a pilha não cresce mais. */
const layers = [
  "translate-x-[5px] -translate-y-[5px] brightness-93",
  "translate-x-[10px] -translate-y-[10px] brightness-86",
  "translate-x-[15px] -translate-y-[15px] brightness-80",
];

/** As cópias de trás de uma pilha. O elemento em volta precisa de `relative isolate`. */
export function CardLayers({ card, quantity }: { card: Card; quantity: number }) {
  return layers.slice(0, Math.max(0, quantity - 1)).map((place, position) => (
    <span key={place} aria-hidden="true" className={`absolute inset-0 ${place}`} style={{ zIndex: -1 - position }}>
      <CardImage card={card} className="shadow-md" />
    </span>
  ));
}
