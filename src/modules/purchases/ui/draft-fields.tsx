import { useId } from "react";
import { printName, type Card } from "@/modules/catalog/domain/card";
import { MAX_STOCK } from "@/modules/stock/domain/stock";
import { StepField } from "@/modules/stock/ui/step-field";
import { readLine, type DraftLine } from "../domain/purchase";

type DraftFieldsProps = {
  card: Card;
  line: DraftLine;
  /** Erros só depois de tentar registrar: antes, o campo vazio é só o próximo passo. */
  showErrors: boolean;
  onChange: (line: DraftLine) => void;
};

/** Quantas cópias a pessoa comprou e quanto pagou em cada uma. */
export function DraftFields({ card, line, showErrors, onChange }: DraftFieldsProps) {
  const id = useId();
  const name = printName(card);
  const { quantity, unitCostCents } = readLine(line);
  const wrongQuantity = showErrors && quantity === null;
  const wrongPrice = (showErrors || line.price.trim() !== "") && unitCostCents === null;

  return (
    <div>
      <StepField
        label={`Cópias compradas de ${name}`}
        lessLabel={`Comprei uma a menos de ${name}`}
        moreLabel={`Comprei mais uma de ${name}`}
        quantity={quantity ?? 0}
        min={1}
        onStep={(delta) => onChange({ ...line, quantity: String((quantity ?? 0) + delta) })}
        input={{
          value: line.quantity,
          onChange: (event) => onChange({ ...line, quantity: event.target.value }),
          "aria-label": `Quantas comprei de ${name}`,
          "aria-invalid": wrongQuantity || undefined,
          "aria-describedby": wrongQuantity ? `${id}-quantity` : undefined,
        }}
      />
      {wrongQuantity && (
        <p id={`${id}-quantity`} role="alert" className="mt-1 text-sm text-danger">
          Digite um número de 1 a {MAX_STOCK}.
        </p>
      )}
      <label htmlFor={`${id}-price`} className="mt-2.5 mb-1 block text-sm font-semibold">
        Paguei por carta<span className="sr-only">, {name}</span>
      </label>
      <div className="flex items-center gap-1.5">
        <span className="text-sm text-ink-soft" aria-hidden="true">
          R$
        </span>
        <input
          id={`${id}-price`}
          data-price
          value={line.price}
          onChange={(event) => onChange({ ...line, price: event.target.value })}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          aria-invalid={wrongPrice || undefined}
          aria-describedby={wrongPrice ? `${id}-wrong` : undefined}
          className="field w-full min-w-0 tabular-nums"
        />
      </div>
      {wrongPrice && (
        <p id={`${id}-wrong`} role={showErrors ? "alert" : undefined} className="mt-1 text-sm text-danger">
          Use o formato 12,50. Se foi de graça, 0.
        </p>
      )}
    </div>
  );
}
