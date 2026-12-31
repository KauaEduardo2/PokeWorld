import { printName, type Card } from "@/modules/catalog/domain/card";
import { CardCaption } from "@/modules/catalog/ui/card-caption";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { StockStep } from "./stock-step";
import type { Stock } from "./use-stock";

/** Deslocamento das cópias de trás; da quarta em diante a pilha não cresce mais. */
const layers = ["translate-x-[5px] -translate-y-[5px] brightness-93", "translate-x-[10px] -translate-y-[10px] brightness-86", "translate-x-[15px] -translate-y-[15px] brightness-80"];

export const copies = (quantity: number) => (quantity === 1 ? "1 cópia" : `${quantity.toLocaleString("pt-BR")} cópias`);

/** Falta ou reserva para as encomendas abertas. */
export function NeedTag({ quantity, needed }: { quantity: number; needed: number }) {
  if (needed === 0) return null;
  const missing = needed - quantity;
  return (
    <p className={`mt-1.5 self-start rounded-full px-2.5 py-0.5 text-sm font-semibold ${missing > 0 ? "bg-warning-soft text-warning-ink" : "bg-info-soft text-info-ink"}`}>
      {missing > 0 ? `${missing === 1 ? "Falta" : "Faltam"} ${missing} de ${needed}` : `${needed} em encomendas`}
    </p>
  );
}

type StockCardProps = {
  card: Card;
  stock: Stock;
  needed: number;
  marks: readonly string[];
  /** Fora do catálogo de adicionar, carta sem cópias fica apagada. */
  fade: boolean;
  onOpen: () => void;
};

/** Uma carta com a pilha de cópias, a quantidade e o que as encomendas pedem dela. */
export function StockCard({ card, stock, needed, marks, fade, onOpen }: StockCardProps) {
  const quantity = stock.quantityOf(card.id);
  const faded = fade && quantity === 0;
  return (
    <li className="flex flex-col">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ver ${printName(card)}, ${copies(quantity)}`}
        className="relative isolate block cursor-zoom-in rounded-[4.6%/3.4%] transition-transform duration-200 hover:-translate-y-1"
      >
        {layers.slice(0, Math.max(0, quantity - 1)).map((place, position) => (
          <span key={place} aria-hidden="true" className={`absolute inset-0 ${place}`} style={{ zIndex: -1 - position }}>
            <CardImage card={card} className="shadow-md" />
          </span>
        ))}
        <span className={`block rounded-[4.6%/3.4%] ${faded ? "outline-2 outline-offset-2 outline-control outline-dashed" : ""}`}>
          <CardImage card={card} className={faded ? "opacity-40 grayscale" : "shadow-md"} />
        </span>
      </button>
      <CardCaption card={card} marks={marks} />
      <NeedTag quantity={quantity} needed={needed} />
      <div className="mt-auto pt-2.5">
        <StockStep card={card} stock={stock} />
      </div>
    </li>
  );
}
