import { printName, type Card } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { copies } from "@/shared/text";
import type { SparePrint } from "@/modules/stock/domain/stock";

/** Aviso de que a pessoa já tem a mesma carta em outra versão. */
export function SpareHint({
  card,
  spares,
  onClick,
}: {
  card: Card;
  spares: readonly SparePrint[];
  onClick: () => void;
}) {
  const [first] = spares;
  if (!first) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-2 flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl bg-info-soft px-2.5 py-1.5 text-left text-sm leading-tight text-info-ink"
    >
      <span className="w-7 shrink-0">
        <CardImage card={first.card} />
      </span>
      <span>
        Você tem {copies(spares.reduce((sum, spare) => sum + spare.copies, 0))} em outra versão
        <span className="sr-only"> de {printName(card)}</span>
      </span>
    </button>
  );
}
