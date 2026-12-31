import Link from "next/link";
import { useRef } from "react";
import { flushSync } from "react-dom";
import { printName } from "@/modules/catalog/domain/card";
import { CardCaption } from "@/modules/catalog/ui/card-caption";
import { CardDialog, SaleRows } from "@/modules/catalog/ui/card-dialog";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { CardLayers } from "@/modules/catalog/ui/card-layers";
import { LigaLink } from "@/modules/catalog/ui/liga-link";
import { copies, NeedTag } from "@/modules/stock/ui/stock-card";
import { formatCents } from "@/shared/money";
import type { DraftLine } from "../domain/purchase";
import { estimatedCents, type ShoppingItem, type SparePrint } from "../domain/shopping";
import { DraftFields } from "./draft-fields";

/** Encomendas citadas na própria carta; as demais ficam na janela dela. */
const SHOWN_USES = 2;

const countSpares = (spares: readonly SparePrint[]) => spares.reduce((sum, spare) => sum + spare.copies, 0);

type ShoppingCardProps = {
  item: ShoppingItem;
  spares: readonly SparePrint[];
  marks: readonly string[];
  /** Só na carta marcada como comprada. */
  line: DraftLine | undefined;
  /** `null` desmarca. */
  onChange: (line: DraftLine | null) => void;
  onOpen: () => void;
};

/** Uma carta que falta: quantas, para quem, quanto deve custar e o que foi pago por ela. */
export function ShoppingCard({ item, spares, marks, line, onChange, onOpen }: ShoppingCardProps) {
  const { card, missing, needed, free, uses } = item;
  const row = useRef<HTMLLIElement>(null);

  /** O botão clicado some: o foco segue para o que apareceu no lugar dele. */
  function toggle(next: DraftLine | null) {
    flushSync(() => onChange(next));
    row.current?.querySelector<HTMLElement>(next ? "[data-price]" : "[data-buy]")?.focus();
  }

  return (
    // A margem de rolagem livra o campo focado da barra presa no topo.
    <li ref={row} className="flex flex-col [&_*]:scroll-mt-36">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Ver ${printName(card)}`}
        className={`relative isolate block cursor-zoom-in rounded-[4.6%/3.4%] transition-transform duration-200 hover:-translate-y-1 ${line ? "outline-3 outline-offset-4 outline-tone" : ""}`}
      >
        <CardLayers card={card} quantity={missing} />
        <CardImage card={card} className="shadow-md" />
        {line && (
          <span aria-hidden="true" className="absolute -top-2 -right-2 grid size-8 place-items-center rounded-full bg-tone font-bold text-white">
            ✓
          </span>
        )}
      </button>
      <CardCaption card={card} marks={marks} />
      {missing > 0 ? (
        <NeedTag quantity={free} needed={needed} />
      ) : (
        <p className="mt-1.5 self-start rounded-full bg-success-soft px-2.5 py-0.5 text-sm font-semibold text-success-ink">Não falta mais</p>
      )}
      {missing > 0 && (
        <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 tabular-nums">
          <span className="font-semibold">{formatCents(estimatedCents(item))}</span>
          <span className="text-sm text-ink-soft">
            {formatCents(card.costCents)} cada{card.standardCost && ", padrão"}
          </span>
        </p>
      )}
      {uses.length > 0 && (
        <p className="mt-1.5 text-sm text-ink-soft">
          Para{" "}
          {uses.slice(0, SHOWN_USES).map(({ sale, quantity }, position) => (
            <span key={sale.id}>
              {position > 0 && ", "}
              <Link href={`/vendas/${sale.id}`} className="text-link text-ink">
                {sale.deckName}
              </Link>{" "}
              ({quantity})
            </span>
          ))}
          {uses.length > SHOWN_USES && ` e mais ${uses.length - SHOWN_USES}`}
        </p>
      )}
      {spares.length > 0 && missing > 0 && (
        <button type="button" onClick={onOpen} className="mt-2 flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl bg-info-soft px-2.5 py-1.5 text-left text-sm leading-tight text-info-ink">
          <span className="w-7 shrink-0">
            <CardImage card={spares[0]!.card} />
          </span>
          <span>
            Você tem {copies(countSpares(spares))} em outra versão<span className="sr-only"> de {printName(card)}</span>
          </span>
        </button>
      )}
      <LigaLink card={card} className="text-link inline-flex min-h-11 items-center self-start text-sm" />
      <div className="mt-auto">
        {line ? (
          <div className="rounded-2xl bg-sky/45 p-3 transition-colors duration-500">
            <DraftFields card={card} line={line} showErrors={false} onChange={onChange} />
            <button type="button" onClick={() => toggle(null)} className="text-link mt-1 min-h-11 text-sm">
              Não comprei<span className="sr-only"> {printName(card)}</span>
            </button>
          </div>
        ) : (
          <button type="button" data-buy onClick={() => toggle({ quantity: String(missing), price: "" })} className="btn-secondary w-full">
            Comprei<span className="sr-only"> {printName(card)}</span>
          </button>
        )}
      </div>
    </li>
  );
}

/** A carta ampliada, com a conta do que falta e as outras versões que a pessoa já tem. */
export function ShoppingCardDialog({ item, spares, onClose }: { item: ShoppingItem; spares: readonly SparePrint[]; onClose: () => void }) {
  const { card, needed, free, missing, uses, held } = item;
  return (
    <CardDialog card={card} onClose={onClose}>
      <p className="text-ink-soft">
        {card.set}, {card.setCode} {card.number}
      </p>
      {uses.length > 0 && (
        <>
          <p className="mt-4">
            As encomendas pedem {needed}, e você tem {free === 0 ? "nenhuma livre" : free === 1 ? "1 livre" : `${free} livres`}.{" "}
            <strong className="font-semibold">{missing === 1 ? "Falta 1." : `Faltam ${missing}.`}</strong>
          </p>
          <h3 className="mt-5 font-semibold">Quem precisa</h3>
          <SaleRows uses={uses} />
        </>
      )}
      {held.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold">Guardadas em decks concluídos</h3>
          <SaleRows uses={held} />
        </>
      )}
      {spares.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold">Você tem em outra versão</h3>
          <ul className="mt-2 flex flex-wrap gap-3">
            {spares.map((spare) => (
              <li key={spare.card.id} className="w-20 text-center text-sm">
                <CardImage card={spare.card} className="shadow-md" />
                <span className="mt-1 block">
                  {spare.card.setCode} {spare.card.number}
                </span>
                <span className="block text-ink-soft">{copies(spare.copies)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink-soft">Valem o mesmo no jogo. Para usar, troque a carta na lista da venda: ela sai daqui, e a entrega baixa a carta certa.</p>
        </>
      )}
      <LigaLink card={card} className="btn-secondary mt-5 self-start" />
    </CardDialog>
  );
}
