import Link from "next/link";
import type { CardUse } from "@/modules/sales/domain/sale";
import { useWorkspace } from "@/modules/workspace/store";
import { Dialog } from "@/shared/ui/dialog";
import type { Card } from "../domain/card";
import { CardImage } from "./card-image";

/** Janela com a carta ampliada e, ao lado, o que a tela tem a dizer sobre ela. */
export function CardDialog({
  card,
  onClose,
  children,
}: {
  card: Card;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog label={card.name} onClose={onClose}>
      <div className="grid gap-7 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CardImage card={card} quality="high" className="mx-auto max-w-72 shadow-xl" />
        <div className="flex flex-col">
          <h2 className="text-2xl font-semibold tracking-tight">{card.name}</h2>
          {children}
          <div className="mt-auto pt-6">
            <button type="button" onClick={onClose} className="btn-secondary">
              Fechar
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

/** Vendas que levam a carta, com link para cada uma. */
export function SaleRows({ uses }: { uses: readonly CardUse[] }) {
  return (
    <ul>
      {uses.map(({ sale, quantity }) => (
        <li key={sale.id}>
          <Link href={`/vendas/${sale.id}`} className="text-link inline-flex min-h-11 items-center">
            {quantity} em {sale.deckName}
            {sale.customer && `, para ${sale.customer}`}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Encomendas abertas que levam a carta. Vazia quando não há nenhuma. */
export function OpenSalesWith({ card }: { card: Card }) {
  const uses = useWorkspace().openSalesWith(card.id);
  return uses.length === 0 ? null : <SaleRows uses={uses} />;
}
