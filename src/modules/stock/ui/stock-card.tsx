import { printName, type Card } from "@/modules/catalog/domain/card";
import { CardCaption } from "@/modules/catalog/ui/card-caption";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { CardLayers } from "@/modules/catalog/ui/card-layers";
import type { DeckDemand } from "@/modules/sales/domain/demand";
import { copies } from "@/shared/text";
import { QuoteNote, SellTag, shortageText } from "./card-demand";
import { StockStep } from "./stock-step";
import type { Stock } from "@/modules/workspace/use-stock";

type StockCardProps = {
  card: Card;
  stock: Stock;
  demand: DeckDemand;
  /** Quantas havia quando a lista foi montada: só tirar cópias daí para baixo explica quem fica sem. */
  before: number;
  marks: readonly string[];
  /** Fora do catálogo de adicionar, carta sem cópias fica apagada. */
  fade: boolean;
  onOpen: () => void;
};

/** Uma carta com a pilha de cópias, a quantidade e quantas dá para vender. */
export function StockCard({ card, stock, demand, before, marks, fade, onOpen }: StockCardProps) {
  const quantity = stock.quantityOf(card.id);
  const shortage = quantity < before ? shortageText(quantity, demand) : null;
  const faded = fade && quantity === 0;
  return (
    // Três linhas da grade, com o controle na do meio: o que aparece e some fica embaixo, e ele não sai de sob o dedo.
    <li className="row-span-3 grid grid-rows-subgrid pb-8">
      <div className="flex flex-col">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Ver ${printName(card)}, ${copies(quantity)}`}
          className="relative isolate block cursor-zoom-in rounded-[4.6%/3.4%] transition-transform duration-200 hover:-translate-y-1"
        >
          <CardLayers card={card} quantity={quantity} />
          <span
            className={`block rounded-[4.6%/3.4%] ${faded ? "outline-2 outline-offset-2 outline-control outline-dashed" : ""}`}
          >
            <CardImage card={card} className={faded ? "opacity-40 grayscale" : "shadow-md"} />
          </span>
        </button>
        <CardCaption card={card} marks={marks} />
        <SellTag quantity={quantity} demand={demand} />
      </div>
      <div className="pt-2.5">
        <StockStep card={card} stock={stock} />
      </div>
      <div>
        <QuoteNote quantity={quantity} demand={demand} />
        <div role="status">{shortage && <p className="mt-1.5 text-sm text-warning-ink">{shortage}</p>}</div>
      </div>
    </li>
  );
}
