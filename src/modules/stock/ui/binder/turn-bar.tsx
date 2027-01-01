type TurnBarProps = {
  /** Páginas à vista. */
  pages: readonly number[];
  last: number;
  sections: readonly string[];
  canGoBack: boolean;
  canGoOn: boolean;
  onMove: (direction: 1 | -1) => void;
};

/** Em que página se está, e os botões que viram. */
export function TurnBar({ pages, last, sections, canGoBack, canGoOn, onMove }: TurnBarProps) {
  return (
    <div className="flex items-center justify-between gap-3.5 px-3.5 pt-0.5 pb-2.5 md:justify-center md:pb-3.5">
      <TurnButton label="Página anterior" path="M10 3 5 8l5 5" disabled={!canGoBack} onClick={() => onMove(-1)} />
      <div role="status" className="min-w-0 flex-1 text-center leading-tight tabular-nums md:max-w-72 md:min-w-58">
        {pages.length > 0 && (
          <p className="font-semibold">
            {pages.length > 1 ? `Páginas ${pages[0]} e ${pages[1]}` : `Página ${pages[0]}`} de {last}
          </p>
        )}
        {sections.length > 0 && <p className="truncate text-sm">{sections.join(" e ")}</p>}
      </div>
      <TurnButton label="Próxima página" path="m6 3 5 5-5 5" disabled={!canGoOn} onClick={() => onMove(1)} />
    </div>
  );
}

/** Nas pontas continua no caminho do teclado, sem virar: o foco não se perde na última página. */
function TurnButton({
  label,
  path,
  disabled,
  onClick,
}: {
  label: string;
  path: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled}
      onClick={onClick}
      className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] border-control bg-white transition-[scale,border-color] duration-150 hover:border-ink active:scale-95 aria-disabled:cursor-default aria-disabled:opacity-45"
    >
      <svg
        viewBox="0 0 16 16"
        className="size-4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
}
