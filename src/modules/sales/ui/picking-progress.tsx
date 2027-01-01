import type { PickingProgress } from "../domain/picking";

/** Quantas cartas do deck já estão separadas, em número e em barra. */
export function PickingBar({
  progress: { picked, total, missing },
  large = false,
}: {
  progress: PickingProgress;
  large?: boolean;
}) {
  return (
    <>
      <p className="flex items-baseline justify-between gap-3 tabular-nums">
        <span className={`font-semibold ${large ? "text-[26px] tracking-tight" : ""}`}>
          {picked} de {total} separadas
        </span>
        <span className="text-ink-soft">
          {missing === 0 ? "completo" : `${missing === 1 ? "falta" : "faltam"} ${missing}`}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label="Cartas separadas"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={picked}
        className="mt-2 h-3 overflow-hidden rounded-full bg-line"
      >
        <span
          className="block h-full rounded-full bg-tone transition-[width] duration-300"
          style={{ width: `${total === 0 ? 0 : (picked / total) * 100}%` }}
        />
      </div>
    </>
  );
}
