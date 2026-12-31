import type { Card } from "@/modules/catalog/domain/card";
import { CardDialog, OpenSalesWith } from "@/modules/catalog/ui/card-dialog";
import { useWorkspace } from "@/modules/workspace/store";
import { Dialog } from "@/shared/ui/dialog";
import { copiesInOtherPrints } from "../domain/stock";
import { Movements } from "./movements";
import { copies, NeedTag } from "./stock-card";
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

export function StockCardDialog({ card, stock, onClose }: { card: Card; stock: Stock; onClose: () => void }) {
  const { cards, neededCopies } = useWorkspace();
  const needed = neededCopies.get(card.id) ?? 0;
  const others = copiesInOtherPrints(card, cards, stock.index);
  return (
    <CardDialog card={card} onClose={onClose}>
      <p className="text-ink-soft">
        {card.set}, {card.setCode} {card.number}
      </p>
      <p className="mt-5 mb-1.5 font-medium">Cópias que você tem</p>
      <div className="max-w-52">
        <StockStep card={card} stock={stock} />
      </div>
      {others > 0 && <p className="mt-2 text-sm text-ink-soft">Mais {copies(others)} em outra versão da mesma carta.</p>}
      {needed > 0 && (
        <>
          <h3 className="mt-6 font-semibold">Encomendas abertas</h3>
          <NeedTag quantity={stock.quantityOf(card.id)} needed={needed} />
          <OpenSalesWith card={card} />
        </>
      )}
      <h3 className="mt-6 font-semibold">Entradas e saídas</h3>
      <Movements cardId={card.id} revision={stock.revision} heading="h4" />
    </CardDialog>
  );
}
