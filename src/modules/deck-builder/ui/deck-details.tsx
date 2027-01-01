import { formatCents } from "@/shared/money";
import styles from "./deck-builder.module.css";

/** A Poké Bola apagada no fundo do catálogo. */
export const Watermark = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 100 100"
    fill="none"
    stroke="currentColor"
    strokeWidth="5"
    className={`max-lg:hidden ${styles.watermark}`}
  >
    <circle cx="50" cy="50" r="46" />
    <path d="M4 50h32M64 50h32" />
    <circle cx="50" cy="50" r="14" />
  </svg>
);

/** O custo só aparece inteiro: com linha pendente, é incompleto. */
export const DeckCost = ({ costCents, incomplete }: { costCents: number | null; incomplete: boolean }) => (
  <dl className="mr-auto leading-tight max-[1399px]:w-full">
    <dt className="text-sm text-ink-soft">Custo das cartas</dt>
    <dd className="font-semibold tabular-nums">
      {costCents !== null ? formatCents(costCents) : incomplete ? "Incompleto" : "Sem cartas"}
    </dd>
  </dl>
);
