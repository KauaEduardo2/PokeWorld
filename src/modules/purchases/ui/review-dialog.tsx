import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { useWorkspace } from "@/modules/workspace/store";
import { formatCents, parseReais } from "@/shared/money";
import { Dialog } from "@/shared/ui/dialog";
import {
  completeLine,
  draftCards,
  draftSummary,
  readLine,
  type Draft,
  type DraftLine,
  type PurchasedCard,
} from "../domain/purchase";
import { DraftFields } from "./draft-fields";

type ReviewDialogProps = {
  draft: Draft;
  onChange: (cardId: string, line: DraftLine) => void;
  /** Devolve o motivo quando não consegue registrar. */
  onRegister: (cards: PurchasedCard[], shippingCents: number) => Promise<string | null>;
  onClose: () => void;
};

/** Última conferência: o que entra no estoque e como fica o custo de cada carta. */
export function ReviewDialog({ draft, onChange, onRegister, onClose }: ReviewDialogProps) {
  const { cardIndex } = useWorkspace();
  const shippingId = useId();
  const content = useRef<HTMLDivElement>(null);
  /** As que chegaram incompletas ficam com os campos abertos: não podem sumir enquanto a pessoa digita. */
  const [open] = useState(
    () => new Set([...draft].filter(([, line]) => completeLine(line) === null).map(([cardId]) => cardId)),
  );
  const [shipping, setShipping] = useState("");
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { cents } = draftSummary(draft);
  const shippingCents = shipping.trim() === "" ? 0 : parseReais(shipping);

  function close() {
    if (!saving) onClose();
  }

  async function register() {
    if (saving) return;
    const cards = draftCards(draft);
    if (cards === null || shippingCents === null) {
      flushSync(() => setChecked(true));
      content.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    const failure = await onRegister(cards, shippingCents);
    setSaving(false);
    setError(failure);
  }

  return (
    <Dialog label="Conferir compra" onClose={close}>
      <div ref={content}>
        <h2 className="text-2xl font-semibold tracking-tight">Conferir compra</h2>
        <p className="mt-1.5 text-ink-soft">
          Ao registrar, as cartas entram no estoque e o custo de cada uma passa a ser o que você pagou.
        </p>
        <ul className="mt-4 divide-y divide-line border-y border-line" aria-label="Cartas compradas">
          {[...draft].map(([cardId, line]) => {
            const card = cardIndex.get(cardId)!;
            const { unitCostCents } = readLine(line);
            const complete = completeLine(line);
            const same = unitCostCents === card.costCents && !card.standardCost;
            return (
              <li key={cardId} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3">
                <span className="w-12 shrink-0">
                  <CardImage card={card} />
                </span>
                <div className="min-w-36 flex-1">
                  <p className="leading-tight font-semibold">{card.name}</p>
                  <p className="text-sm text-ink-soft tabular-nums">
                    {card.setCode} {card.number}
                    {unitCostCents !== null &&
                      (same
                        ? `, custo continua ${formatCents(unitCostCents)}`
                        : `, custo de ${formatCents(card.costCents)}${card.standardCost ? " (padrão)" : ""} para ${formatCents(unitCostCents)}`)}
                  </p>
                </div>
                {open.has(cardId) || !complete ? (
                  <div className="w-full sm:w-44">
                    <DraftFields
                      card={card}
                      line={line}
                      showErrors={checked}
                      onChange={(next) => onChange(cardId, next)}
                    />
                  </div>
                ) : (
                  <p className="text-right tabular-nums">
                    <span className="font-semibold">{formatCents(complete.quantity * complete.unitCostCents)}</span>
                    <span className="block text-sm text-ink-soft">
                      {complete.quantity} × {formatCents(complete.unitCostCents)}
                    </span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex items-center justify-between gap-4 tabular-nums">
          <span>Cartas</span>
          <span>{formatCents(cents)}</span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-4">
          <label htmlFor={shippingId}>
            Frete, se teve{" "}
            <span className="block text-sm text-ink-soft">Fica anotado, mas não entra no custo das cartas.</span>
          </label>
          <input
            id={shippingId}
            value={shipping}
            onChange={(event) => setShipping(event.target.value)}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            aria-invalid={shippingCents === null || undefined}
            aria-describedby={shippingCents === null ? `${shippingId}-wrong` : undefined}
            className="field w-28 shrink-0 text-right tabular-nums"
          />
        </div>
        {shippingCents === null && (
          <p id={`${shippingId}-wrong`} role="alert" className="mt-1 text-right text-sm text-danger">
            Use o formato 12,50.
          </p>
        )}
        <p className="mt-3 flex items-center justify-between gap-4 text-xl font-semibold tabular-nums">
          <span>Total pago</span>
          <span>{formatCents(cents + (shippingCents ?? 0))}</span>
        </p>
        {error && (
          <p role="alert" className="panel-danger mt-4">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" onClick={register} aria-disabled={saving} className="btn-primary">
            {saving ? "Registrando" : "Registrar compra"}
          </button>
          <button type="button" onClick={close} aria-disabled={saving} className="btn-secondary">
            Voltar
          </button>
        </div>
      </div>
    </Dialog>
  );
}
