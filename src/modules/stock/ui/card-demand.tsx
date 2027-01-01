import Link from "next/link";
import { shortDecks, type DeckDemand } from "@/modules/sales/domain/demand";
import type { CardUse } from "@/modules/sales/domain/sale";
import { SaleThumb } from "@/modules/sales/ui/sale-thumb";
import { StatusBadge } from "@/modules/sales/ui/status-badge";
import { useWorkspace } from "@/modules/workspace/store";
import { copies, shortList } from "@/shared/text";
import { PokeBall } from "@/shared/ui/poke-ball";
import { Tag } from "@/shared/ui/tag";
import { availability } from "../domain/stock";

export const MissingTag = ({ missing, needed }: { missing: number; needed: number }) => (
  <Tag tone="warning">
    {missing === 1 ? "Falta" : "Faltam"} {missing} de {needed}
  </Tag>
);

type DemandProps = { quantity: number; demand: DeckDemand };

/** Um aviso só sobre os decks. Carta que nenhum deck pede não tem aviso. */
export function SellTag({ quantity, demand }: DemandProps) {
  const { free, missing, miscounted } = availability(quantity, demand);
  if (demand.reserved === 0) return null;
  if (miscounted) return <Tag tone="warning">Confira a contagem</Tag>;
  if (missing > 0) return <MissingTag missing={missing} needed={demand.reserved} />;
  if (free === 0) return <Tag tone="neutral">Todas em decks</Tag>;
  return (
    <Tag tone="success">
      <PokeBall className="mr-1.5 -ml-1 inline-block size-4 align-[-3px]" />
      Pode vender {free}
    </Tag>
  );
}

/** Quanto os orçamentos pedem, só quando as livres não cobrem. */
export function QuoteNote({ quantity, demand }: DemandProps) {
  const { quoted, quotes } = demand;
  if (quoted <= availability(quantity, demand).free) return null;
  return (
    <p className="mt-1.5 text-sm text-ink-soft">
      {quotes.length === 1 ? "Orçamento pede" : "Orçamentos pedem"} {quoted}
    </p>
  );
}

/** Diz quem fica sem carta. Nulo quando há para todos. */
export function shortageText(quantity: number, demand: DeckDemand) {
  const { missing } = availability(quantity, demand);
  if (missing === 0) return null;
  const decks = shortDecks(demand).map(({ sale }) =>
    sale.customer ? `${sale.deckName} de ${sale.customer}` : sale.deckName,
  );
  return `${missing === 1 ? "Falta" : "Faltam"} ${copies(missing)} para ${shortList(decks, 2)}.`;
}

function sellResult(quantity: number, demand: DeckDemand) {
  const { free, missing, miscounted } = availability(quantity, demand);
  const { reserved, packed } = demand;
  if (miscounted)
    return {
      title: "Confira a contagem",
      figure: "?",
      detail: `Os decks já levaram ${packed}, e o estoque conta ${quantity}`,
      color: "text-warning-ink",
    };
  if (missing > 0)
    return {
      title: missing === 1 ? "Falta" : "Faltam",
      figure: missing,
      detail: `Os decks pedem ${reserved}`,
      color: "text-warning-ink",
    };
  const sell = { title: "Pode vender", figure: free, color: free > 0 ? "text-success-ink" : "" };
  if (reserved === 0) return { ...sell, detail: "Nenhum deck usa" };
  if (free === 0) return { ...sell, detail: "Todas vão para os decks" };
  return { ...sell, detail: `${reserved} ${reserved === 1 ? "fica" : "ficam"} para os decks` };
}

/** Na carta ampliada: o número que importa para vender avulsa. */
export function SellPanel({ quantity, demand }: DemandProps) {
  const { title, figure, detail, color } = sellResult(quantity, demand);
  return (
    <>
      <p className={`font-semibold ${color}`}>{title}</p>
      <p className={`mt-1.5 text-5xl leading-none font-semibold tracking-tight tabular-nums ${color}`}>{figure}</p>
      <p className="mt-1.5 text-sm text-balance text-ink-soft">{detail}</p>
    </>
  );
}

/** Vendas que levam a carta, com a situação e as cópias de cada uma. */
export function DeckRows({ uses }: { uses: readonly (CardUse & { picked?: number })[] }) {
  const { cardIndex } = useWorkspace();
  return (
    <ul className="divide-y divide-line border-y border-line">
      {uses.map(({ sale, quantity, picked }) => (
        <li key={sale.id}>
          <Link href={`/vendas/${sale.id}`} className="group flex items-center gap-3 py-2">
            <SaleThumb cover={cardIndex.get(sale.coverCardId ?? "")} />
            <span className="min-w-0 flex-1">
              <span className="block leading-tight font-semibold group-hover:underline">{sale.deckName}</span>
              <span className="mb-1 block text-sm text-ink-soft">
                {sale.customer ? `para ${sale.customer}` : "Sem cliente"}
              </span>
              <StatusBadge status={sale.status} />
            </span>
            <span className="text-right tabular-nums">
              <span className="block text-lg font-semibold">
                <span aria-hidden="true">{quantity}</span>
                <span className="sr-only">{copies(quantity)}</span>
              </span>
              {sale.status === "assembling" && (
                <span className="block text-sm text-ink-soft">
                  {picked} {picked === 1 ? "separada" : "separadas"}
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
