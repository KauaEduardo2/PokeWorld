import { MAX_STOCK } from "../domain/stock";

const button =
  "cursor-pointer text-xl leading-none transition-colors hover:bg-neutral-soft aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";

type StepFieldProps = {
  label: string;
  lessLabel: string;
  moreLabel: string;
  quantity: number;
  min: number;
  onStep: (delta: 1 | -1) => void;
  /** O campo do meio, que também aceita digitar. */
  input: React.ComponentProps<"input"> & { "aria-label": string };
};

/** O desenho do controle "− quantidade +". Quem usa guarda o texto digitado e decide quando ele vale. */
export function StepField({ label, lessLabel, moreLabel, quantity, min, onStep, input }: StepFieldProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid h-11 grid-cols-[44px_minmax(0,1fr)_44px] overflow-hidden rounded-full border-[1.5px] border-control bg-white *:-outline-offset-3 *:focus-visible:rounded-full"
    >
      <button
        type="button"
        aria-label={lessLabel}
        aria-disabled={quantity <= min}
        onClick={() => quantity > min && onStep(-1)}
        className={button}
      >
        <span aria-hidden="true">−</span>
      </button>
      <input
        inputMode="numeric"
        autoComplete="off"
        onFocus={(event) => event.target.select()}
        className="min-w-0 bg-transparent text-center text-lg font-bold tabular-nums"
        {...input}
      />
      <button
        type="button"
        aria-label={moreLabel}
        aria-disabled={quantity >= MAX_STOCK}
        onClick={() => quantity < MAX_STOCK && onStep(1)}
        className={button}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
