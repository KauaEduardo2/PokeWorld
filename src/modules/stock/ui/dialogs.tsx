import type { Card } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import type { DeckDemand } from "@/modules/sales/domain/demand";
import { useWorkspace } from "@/modules/workspace/store";
import { copies } from "@/shared/text";
import { Dialog } from "@/shared/ui/dialog";
import { Scene } from "@/shared/ui/scene";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { copiesInOtherPrints } from "../domain/stock";
import { DeckRows, SellPanel } from "./card-demand";
import { Movements } from "./movements";
import { StockStep } from "./stock-step";
import type { Stock } from "./use-stock";

export function HistoryDialog({ revision, onClose }: { revision: number; onClose: () => void }) {
  return (
    <Dialog label="Entradas e saídas" onClose={onClose}>
      <h2 className="text-2xl font-semibold tracking-tight">Entradas e saídas</h2>
      <Movements revision={revision} heading="h3" />
      <button type="button" onClick={onClose} className="btn-secondary mt-6 block">
        Fechar
      </button>
    </Dialog>
  );
}

const panel = "flex min-h-40 flex-col items-center rounded-[22px] bg-white px-1 py-5 md:px-4";

/** A carta no centro, entre quantas há e quantas dá para vender; embaixo, quem a usa e o que entrou e saiu. */
export function StockCardDialog({ card, stock, demand, onClose }: { card: Card; stock: Stock; demand: DeckDemand; onClose: () => void }) {
  const { cards } = useWorkspace();
  const quantity = stock.quantityOf(card.id);
  const others = copiesInOtherPrints(card, cards, stock.index);
  return (
    <Dialog label={card.name} onClose={onClose} size="wide">
      <div style={toneStyle(toneOf(card))}>
        {/* Sem altura, para ficar sobre a cena; preso no topo, para continuar à mão ao rolar. */}
        <div className="sticky top-3 z-10 flex h-0 justify-end pr-3 md:top-4 md:pr-4">
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-white shadow-sm">
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="m3 3 10 10M13 3 3 13" />
            </svg>
          </button>
        </div>
        <Scene ball={false} className="rounded-none! px-3 pt-6 pb-5 text-center md:px-8 md:pb-8">
          <h2 className="px-12 text-2xl font-semibold tracking-tight">{card.name}</h2>
          <p className="mt-0.5 px-10 text-balance text-tone">
            {card.set},{" "}
            <span className="whitespace-nowrap">
              {card.setCode} {card.number}
            </span>
          </p>
          <div className="mt-5 grid grid-cols-2 items-center gap-x-2.5 gap-y-5 md:grid-cols-[minmax(0,1fr)_14rem_minmax(0,1fr)] md:gap-x-8">
            <CardImage card={card} quality="high" className="col-span-2 mx-auto max-w-44 shadow-xl md:order-1 md:col-span-1 md:max-w-none" />
            <div className={`self-stretch md:self-center ${panel}`}>
              <p className="font-semibold">Você tem</p>
              <div className="mt-3 w-full max-w-44">
                <StockStep card={card} stock={stock} />
              </div>
              {others > 0 && <p className="mt-2 text-sm text-balance text-ink-soft">Mais {copies(others)} em outra versão</p>}
            </div>
            <div role="status" className={`self-stretch md:order-2 md:self-center ${panel}`}>
              <SellPanel quantity={quantity} demand={demand} />
            </div>
          </div>
        </Scene>
        <div className="grid gap-x-8 gap-y-6 px-5 py-6 md:grid-cols-2 md:px-8 md:pb-8">
          <div className="space-y-6">
            <section>
              <h3 className="mb-2 font-semibold">Decks que usam</h3>
              {demand.decks.length > 0 ? <DeckRows uses={demand.decks} /> : <p className="text-ink-soft">Nenhum deck encomendado.</p>}
            </section>
            {demand.quotes.length > 0 && (
              <section>
                <h3 className="font-semibold">Orçamentos</h3>
                <p className="mb-2 text-sm text-ink-soft">Ainda não confirmados: não seguram cópias.</p>
                <DeckRows uses={demand.quotes} />
              </section>
            )}
          </div>
          <section>
            <h3 className="font-semibold">Entradas e saídas</h3>
            <Movements cardId={card.id} revision={stock.revision} heading="h4" />
          </section>
        </div>
      </div>
    </Dialog>
  );
}
