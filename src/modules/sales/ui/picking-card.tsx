import Link from "next/link";
import { printName } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { countCopies } from "@/modules/decks/domain/deck";
import type { SparePrint } from "@/modules/stock/domain/stock";
import { SpareHint } from "./spare-hint";
import { copies, shortList } from "@/shared/text";
import { PokeBall } from "@/shared/ui/poke-ball";
import { Tag } from "@/shared/ui/tag";
import type { PickingItem } from "../domain/picking";

/** Até aqui cada cópia é uma Poké Bola; acima disso, uma barra. */
const MAX_BALLS = 4;

type PickingCardProps = {
  item: PickingItem;
  spares: readonly SparePrint[];
  error: string | undefined;
  onStep: (delta: number) => void;
  onSpares: () => void;
};

/** Uma carta do deck: tocar nela separa uma cópia. */
export function PickingCard({ item, spares, error, onStep, onSpares }: PickingCardProps) {
  const { card, needed, picked, inStock, toBuy, uncounted, held } = item;
  const name = printName(card);
  const ready = picked === needed;
  const elsewhere = countCopies(held);

  return (
    <li className="flex flex-col">
      <button
        type="button"
        aria-disabled={ready}
        aria-label={`Separar uma cópia de ${name}. ${picked} de ${needed} separadas`}
        onClick={() => onStep(1)}
        className={`relative block cursor-pointer touch-manipulation rounded-[4.6%/3.4%] transition-transform duration-150 active:scale-97 aria-disabled:cursor-default aria-disabled:active:scale-100 ${ready ? "outline-3 outline-offset-3 outline-tone" : ""}`}
      >
        <CardImage
          card={card}
          className={`shadow-md transition-[filter,opacity] duration-300 ${picked === 0 ? "opacity-60 grayscale-80" : ""}`}
        />
        <span
          key={picked} // refaz a animação a cada cópia
          className={`absolute right-1.5 bottom-1.5 animate-[bump_0.26s] rounded-full px-3 py-1 text-lg font-bold text-white tabular-nums ring-2 ring-paper ${ready ? "bg-tone" : "bg-ink"}`}
        >
          {ready && "✓ "}
          {picked} de {needed}
        </span>
      </button>
      {needed <= MAX_BALLS ? (
        <span aria-hidden="true" className="mt-3 flex gap-1.5">
          {Array.from({ length: needed }, (_, position) => (
            <PokeBall
              key={position}
              className={`size-5.5 transition-[filter,opacity] duration-200 ${position < picked ? "" : "opacity-25 grayscale"}`}
            />
          ))}
        </span>
      ) : (
        <span aria-hidden="true" className="mt-5 mb-1.5 block h-2 overflow-hidden rounded-full bg-line">
          <span
            className="block h-full bg-tone transition-[width] duration-200"
            style={{ width: `${(picked / needed) * 100}%` }}
          />
        </span>
      )}
      <h3 className="mt-2 leading-tight font-semibold">{card.name}</h3>
      <p className="text-sm text-ink-soft">
        {card.setCode} {card.number}
      </p>
      {ready && <Tag tone="success">Pronta</Tag>}
      {inStock > 0 && <Tag tone="info">No estoque: separe {inStock}</Tag>}
      {toBuy > 0 && <Tag tone="warning">Falta comprar {toBuy}</Tag>}
      {toBuy > 0 && elsewhere > 0 && (
        <p className="mt-1.5 text-sm text-ink-soft">
          {copies(elsewhere)} em {held.length === 1 ? "outro deck" : "outros decks"}:{" "}
          {shortList(
            held.map(({ sale }) => sale.deckName),
            2,
          )}
        </p>
      )}
      {uncounted > 0 && (
        <p className="mt-1.5 text-sm text-warning-ink">
          {uncounted} além do que o estoque conta.{" "}
          {/* Em "adicionar" aparecem também as cartas que o estoque conta como zero. */}
          <Link
            href={`/estoque?modo=adicionar&busca=${encodeURIComponent(`${card.setCode} ${card.number}`)}`}
            className="text-link inline-block min-h-6 font-semibold"
          >
            Conferir<span className="sr-only"> {name} no estoque</span>
          </Link>
        </p>
      )}
      <SpareHint card={card} spares={spares} onClick={onSpares} />
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-auto grid grid-cols-[52px_1fr] gap-2 pt-3">
        <button
          type="button"
          aria-label={`Tirar uma cópia de ${name}`}
          aria-disabled={picked === 0}
          onClick={() => onStep(-1)}
          className="btn-secondary min-h-12 touch-manipulation px-0 text-2xl aria-disabled:cursor-default aria-disabled:opacity-40"
        >
          <span aria-hidden="true">−</span>
        </button>
        <button
          type="button"
          aria-label={`Todas as cópias de ${name}`}
          aria-disabled={ready}
          onClick={() => onStep(needed)}
          className="btn-secondary min-h-12 touch-manipulation px-0 aria-disabled:cursor-default aria-disabled:opacity-40"
        >
          Todas
        </button>
      </div>
    </li>
  );
}
