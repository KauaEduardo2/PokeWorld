"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DeckArt } from "@/modules/decks/ui/deck-art";
import { useExample } from "@/modules/example/store";
import { centsToInput, formatCents, parseReais } from "@/shared/money";
import { FormField } from "@/shared/ui/form-field";
import { BackLink, PageHeader, pageClass } from "@/shared/ui/page";
import { Scene } from "@/shared/ui/scene";
import { toneStyle } from "@/shared/ui/tone";
import type { Sale } from "../domain/sale";
import { SaleNotFound } from "./sale-view";

const moneyError = "Use o formato 12,50.";

/** Cria um orçamento ou altera um que ainda não foi confirmado. */
export function SaleForm({ saleId, deckSlug }: { saleId?: number; deckSlug?: string }) {
  const { findSale } = useExample();
  const sale = saleId === undefined ? undefined : findSale(saleId);
  if (saleId !== undefined && sale?.status !== "quote") return <SaleNotFound />;
  return <Form sale={sale} deckSlug={deckSlug} />;
}

function Form({ sale, deckSlug }: { sale: Sale | undefined; deckSlug: string | undefined }) {
  const router = useRouter();
  const { decks, cardIndex, findDeck, figuresOf, saveSale, today } = useExample();
  const [slug, setSlug] = useState(sale?.deckSlug ?? (deckSlug && findDeck(deckSlug) ? deckSlug : decks[0]!.slug));
  const deck = findDeck(slug)!;
  const [customer, setCustomer] = useState(sale?.customer ?? "");
  const [dueOn, setDueOn] = useState(sale?.dueOn ?? "");
  // Enquanto a pessoa não mexe no valor, ele acompanha o preço do deck.
  const [typedPrice, setTypedPrice] = useState<string | null>(sale ? centsToInput(sale.priceCents) : null);
  const [fees, setFees] = useState(centsToInput(sale?.feesCents ?? 0));
  const [shipping, setShipping] = useState(centsToInput(sale?.shippingCents ?? 0));
  const [notes, setNotes] = useState(sale?.notes ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const price = typedPrice ?? centsToInput(deck.priceCents);
  const priceCents = parseReais(price);
  const feesCents = parseReais(fees || "0");
  const shippingCents = parseReais(shipping || "0");
  const draft = {
    id: sale?.id,
    customer: customer.trim() || null,
    deckSlug: slug,
    deckName: deck.name,
    coverCardId: deck.coverCardId,
    status: "quote" as const,
    quotedOn: sale?.quotedOn ?? today,
    dueOn: dueOn || null,
    paidOn: null,
    deliveredOn: null,
    payment: null,
    priceCents: priceCents ?? 0,
    feesCents: feesCents ?? 0,
    shippingCents: shippingCents ?? 0,
    notes: notes.trim(),
    soldCards: null,
  };
  const { costCents, profitCents } = figuresOf({ ...draft, id: 0 });
  const valid = priceCents !== null && feesCents !== null && shippingCents !== null;

  function chooseDeck(next: string) {
    // Um valor igual ao preço do deck anterior não foi negociado: acompanha o novo deck.
    if (priceCents === deck.priceCents) setTypedPrice(null);
    setSlug(next);
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (!valid) {
      const form = event.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setSaving(true); // um segundo clique criaria outra venda
    router.push(`/vendas/${saveSale(draft)}`);
  }

  const money = (label: string, value: string, onChange: (value: string) => void, invalid: boolean, hint?: string) => (
    <FormField label={label} hint={hint} error={submitted && invalid ? moneyError : null}>
      {(props) => <input {...props} value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" className="field w-full tabular-nums" />}
    </FormField>
  );

  return (
    <section className={pageClass} style={toneStyle(deck.tone)}>
      <BackLink href={sale ? `/vendas/${sale.id}` : "/vendas"}>{sale ? `Venda ${sale.id}` : "Todas as vendas"}</BackLink>
      <PageHeader title={sale ? "Editar orçamento" : "Nova venda"} description="Começa como orçamento. O pagamento e os custos são registrados quando você confirmar." />
      <form onSubmit={handleSubmit} noValidate className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid content-start gap-5 sm:grid-cols-2">
          <FormField label="Deck" className="sm:col-span-2">
            {(props) => (
              <select {...props} value={slug} onChange={(event) => chooseDeck(event.target.value)} className="field w-full">
                {decks.map((option) => (
                  <option key={option.slug} value={option.slug}>
                    {option.name}, {formatCents(option.priceCents)}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          <FormField label="Cliente" hint="Opcional. Só o nome já basta.">
            {(props) => <input {...props} value={customer} onChange={(event) => setCustomer(event.target.value)} maxLength={100} autoComplete="off" className="field w-full" />}
          </FormField>
          <FormField label="Entregar até" hint="Opcional.">
            {(props) => <input {...props} type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} className="field w-full" />}
          </FormField>
          {money("Valor da venda, em reais", price, setTypedPrice, priceCents === null)}
          {money("Taxas, em reais", fees, setFees, feesCents === null, "Como a da maquininha.")}
          {money("Envio pago por você, em reais", shipping, setShipping, shippingCents === null)}
          <FormField label="Observações" className="sm:col-span-2">
            {(props) => <textarea {...props} value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} maxLength={1000} className="field w-full py-3" />}
          </FormField>
        </div>
        <div className="space-y-6 xl:sticky xl:top-6 xl:self-start">
          <Scene className="min-h-60">
            <DeckArt deck={deck} cards={cardIndex} />
          </Scene>
          <dl className="grid grid-cols-2 gap-y-1.5 tabular-nums [&_dd]:text-right [&_dd]:font-semibold">
            <dt>Custo das cartas</dt>
            <dd>{costCents === null ? "Incompleto" : formatCents(costCents)}</dd>
            <dt>Lucro previsto</dt>
            <dd className={profitCents !== null && profitCents < 0 ? "text-danger" : ""}>
              {profitCents === null || !valid ? "Indefinido" : formatCents(profitCents)}
            </dd>
          </dl>
          {costCents === null && <p className="panel-warning">Dá para salvar o orçamento, mas a venda só pode ser confirmada com o deck completo e todos os custos.</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              Salvar orçamento
            </button>
            <Link href={sale ? `/vendas/${sale.id}` : "/vendas"} className="btn-secondary">
              Cancelar
            </Link>
          </div>
        </div>
      </form>
    </section>
  );
}
