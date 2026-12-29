"use client";

import Link from "next/link";
import { useState } from "react";
import { CardList, type CardLine } from "@/modules/catalog/ui/card-list";
import { resolveCards } from "@/modules/decks/domain/deck";
import { DeckArt } from "@/modules/decks/ui/deck-art";
import { DeckIssues } from "@/modules/decks/ui/deck-issues";
import { useExample } from "@/modules/example/store";
import { formatDay } from "@/shared/date";
import { formatCents } from "@/shared/money";
import { Dialog } from "@/shared/ui/dialog";
import { BackLink, EmptyState, pageClass } from "@/shared/ui/page";
import { Scene } from "@/shared/ui/scene";
import { toneStyle } from "@/shared/ui/tone";
import { confirmationBlockers, confirmSale, moveSale, paymentMethods, progress, statusLabels, type PaymentMethod, type Sale } from "../domain/sale";
import { StatusBadge } from "./status-badge";

const titleId = "sale-title";

export function SaleView({ id }: { id: number }) {
  const { findSale, findDeck, cardIndex, figuresOf } = useExample();
  const sale = findSale(id);
  if (!sale) return <SaleNotFound />;

  const deck = findDeck(sale.deckSlug);
  const { costCents, profitCents } = figuresOf(sale);
  const undone = sale.status === "cancelled" || sale.status === "returned";
  // Venda paga e desfeita: o que foi gasto com taxa e envio vira perda.
  const lossCents = undone && sale.paidOn ? sale.feesCents + sale.shippingCents : 0;
  const soldCost = new Map(sale.soldCards?.map((line) => [line.cardId, line.unitCostCents]));
  const lines: CardLine[] = resolveCards(sale.soldCards ?? deck?.cards ?? [], cardIndex).map(({ card, quantity }) => ({
    card,
    quantity,
    unitCostCents: sale.soldCards ? (soldCost.get(card.id) ?? null) : card.costCents,
  }));
  const rows: [label: string, value: string][] = [
    ["Valor da venda", formatCents(sale.priceCents)],
    ["Custo das cartas", costCents === null ? "Incompleto" : formatCents(-costCents)],
    ["Taxas", formatCents(-sale.feesCents)],
    ["Envio", formatCents(-sale.shippingCents)],
  ];

  return (
    <div style={deck && toneStyle(deck.tone)} className={pageClass}>
      <BackLink href="/vendas">Todas as vendas</BackLink>
      <Scene className="flex min-h-96 items-end p-6 md:min-h-72 md:p-8">
        <DeckArt deck={sale} cards={cardIndex} />
        <div className="relative z-10">
          <StatusBadge status={sale.status} />
          <h1 id={titleId} tabIndex={-1} className="mt-3 max-w-md text-4xl font-semibold tracking-tight md:text-5xl">{sale.deckName}</h1>
          <p className="mt-2 text-tone">
            Venda {sale.id}, {sale.customer ? `para ${sale.customer}` : "sem cliente informado"}
          </p>
        </div>
      </Scene>

      <div className="space-y-10 py-8 md:px-4">
        {!undone && <Progress sale={sale} />}
        <Actions sale={sale} />

        <div className="grid gap-10 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 text-xl font-semibold">Resultado</h2>
            <dl className="tabular-nums">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 py-1.5">
                  <dt className="text-ink-soft">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div className="mt-2 flex justify-between gap-4 border-t border-line pt-3 text-lg font-semibold">
                <dt>{undone ? "Perda" : sale.status === "quote" ? "Lucro previsto" : "Lucro"}</dt>
                <dd className={undone ? "" : profitCents === null ? "" : profitCents < 0 ? "text-danger" : "text-gain"}>
                  {undone ? formatCents(lossCents) : profitCents === null ? "Indefinido" : formatCents(profitCents)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-ink-soft">
              {undone
                ? "O valor e as cartas saíram do resultado. Taxas e envio já pagos contam como perda."
                : sale.soldCards
                  ? "Custos guardados na confirmação. Mudar o deck ou o preço das cartas não altera esta venda."
                  : "Os custos acompanham o deck até você confirmar."}
            </p>
          </section>
          <section>
            <h2 className="mb-3 text-xl font-semibold">Detalhes</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
              <dt className="text-ink-soft">Orçamento</dt>
              <dd>{formatDay(sale.quotedOn)}</dd>
              <dt className="text-ink-soft">Pagamento</dt>
              <dd>{sale.paidOn ? `${sale.payment}, ${formatDay(sale.paidOn)}` : "A receber"}</dd>
              <dt className="text-ink-soft">{sale.deliveredOn ? "Entregue" : "Entregar até"}</dt>
              <dd>{sale.deliveredOn ? formatDay(sale.deliveredOn) : sale.dueOn ? formatDay(sale.dueOn) : "Sem prazo"}</dd>
              <dt className="text-ink-soft">Deck</dt>
              <dd>
                {deck ? (
                  <Link href={`/decks/${deck.slug}`} className="text-link">
                    {deck.name}
                  </Link>
                ) : (
                  sale.deckName
                )}
              </dd>
              {sale.notes && (
                <>
                  <dt className="text-ink-soft">Observações</dt>
                  <dd className="whitespace-pre-wrap">{sale.notes}</dd>
                </>
              )}
            </dl>
          </section>
        </div>

        <section>
          <h2 className="mb-5 text-xl font-semibold">{sale.soldCards ? "Cartas vendidas" : "Cartas do deck"}</h2>
          <CardList lines={lines} />
        </section>
      </div>
    </div>
  );
}

function Progress({ sale }: { sale: Sale }) {
  const current = progress.indexOf(sale.status);
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Andamento">
      {progress.map((status, index) => (
        <li key={status} aria-current={index === current ? "step" : undefined} className={index <= current ? "font-semibold" : "text-ink-soft"}>
          <span className={`mb-2 block h-2 rounded-full transition-colors duration-500 ${index <= current ? "bg-tone" : "bg-line"}`} />
          <span className="text-sm md:text-base">{statusLabels[status]}</span>
        </li>
      ))}
    </ol>
  );
}

const next: Partial<Record<Sale["status"], { to: "assembling" | "delivered"; label: string }>> = {
  confirmed: { to: "assembling", label: "Começar a montar" },
  assembling: { to: "delivered", label: "Marcar como entregue" },
};
const undo: Partial<Record<Sale["status"], { to: "cancelled" | "returned"; label: string; warning: string }>> = {
  quote: { to: "cancelled", label: "Cancelar orçamento", warning: "Este orçamento não poderá ser reaberto." },
  confirmed: { to: "cancelled", label: "Cancelar venda", warning: "A venda sai do faturamento. Devolva o dinheiro ao cliente por fora: o sistema não faz isso." },
  assembling: { to: "cancelled", label: "Cancelar venda", warning: "A venda sai do faturamento. Devolva o dinheiro ao cliente por fora: o sistema não faz isso." },
  delivered: { to: "returned", label: "Registrar devolução", warning: "A venda sai do faturamento, e taxas e envio já pagos contam como perda." },
};

function Actions({ sale }: { sale: Sale }) {
  const { findDeck, cardIndex, marks, today, saveSale, summaryOf } = useExample();
  const [dialog, setDialog] = useState<"confirm" | "undo" | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>("Pix");
  const deck = findDeck(sale.deckSlug);
  const blockers = sale.status === "quote" ? confirmationBlockers(deck, cardIndex, marks) : [];
  const step = next[sale.status];
  const reversal = undo[sale.status];
  if (!step && !reversal) return null;

  function apply(changed: Sale) {
    saveSale(changed);
    setDialog(null);
    // O botão usado pode sumir com a mudança; o título é um lugar estável para o foco.
    requestAnimationFrame(() => document.getElementById(titleId)?.focus());
  }

  return (
    <div>
      {sale.status === "quote" && deck && (
        <div className="mb-4 empty:hidden">
          <DeckIssues deck={deck} summary={summaryOf(deck)} editHref={`/decks/${deck.slug}/editar`} />
          {blockers.length > 0 && <p className="mt-3">Para confirmar a venda, a lista precisa estar definida e com todos os custos.</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {sale.status === "quote" && (
          <>
            <button type="button" className="btn-primary" disabled={blockers.length > 0} onClick={() => setDialog("confirm")}>
              Receber e confirmar
            </button>
            <Link href={`/vendas/${sale.id}/editar`} className="btn-secondary">
              Editar
            </Link>
          </>
        )}
        {step && (
          <button type="button" className="btn-primary" onClick={() => apply(moveSale(sale, step.to, today))}>
            {step.label}
          </button>
        )}
        {reversal && (
          <button type="button" className="btn-secondary text-danger" onClick={() => setDialog("undo")}>
            {reversal.label}
          </button>
        )}
      </div>

      {dialog === "confirm" && deck && (
        <Dialog label="Receber e confirmar" onClose={() => setDialog(null)}>
          <h2 className="text-2xl font-semibold tracking-tight">Receber {formatCents(sale.priceCents)}</h2>
          <p className="mt-2 text-ink-soft">As cartas e os custos de hoje ficam guardados nesta venda.</p>
          <fieldset className="mt-5">
            <legend className="mb-2 font-medium">Como foi pago</legend>
            <div className="flex flex-wrap gap-2">
              {paymentMethods.map((method) => (
                <label key={method} className="btn-secondary has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
                  <input type="radio" name="payment" checked={payment === method} onChange={() => setPayment(method)} className="sr-only" />
                  {method}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-7 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={() => apply(confirmSale(sale, deck, cardIndex, marks, payment, today))}
            >
              Confirmar venda
            </button>
            <button type="button" className="btn-secondary" onClick={() => setDialog(null)}>
              Voltar
            </button>
          </div>
        </Dialog>
      )}
      {dialog === "undo" && reversal && (
        <Dialog label={reversal.label} onClose={() => setDialog(null)}>
          <h2 className="text-2xl font-semibold tracking-tight">{reversal.label}?</h2>
          <p className="mt-2 text-ink-soft">{reversal.warning}</p>
          <div className="mt-7 flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => setDialog(null)}>
              Manter como está
            </button>
            <button
              type="button"
              className="btn-secondary text-danger"
              onClick={() => apply(moveSale(sale, reversal.to, today))}
            >
              {reversal.label}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export function SaleNotFound() {
  return (
    <div className={pageClass}>
      <EmptyState title="Esta venda não existe ou não pode ser editada">
        <p>Mudanças de exemplo somem quando a página é recarregada.</p>
        <Link href="/vendas" className="btn-secondary">
          Ver todas as vendas
        </Link>
      </EmptyState>
    </div>
  );
}
