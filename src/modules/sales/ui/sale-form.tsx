"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { findCover } from "@/modules/decks/domain/cover";
import { emptyList } from "@/modules/decks/domain/deck";
import { DeckArt } from "@/modules/decks/ui/deck-art";
import { ListImport } from "@/modules/decks/ui/list-import";
import { send, useWorkspace } from "@/modules/workspace/store";
import { centsToInput, formatCents, parseReais } from "@/shared/money";
import { FormField } from "@/shared/ui/form-field";
import { BackLink, PageHeader, pageClass } from "@/shared/ui/page";
import { Scene } from "@/shared/ui/scene";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { UnsavedGuard } from "@/shared/ui/unsaved-guard";
import { useFocusAfter } from "@/shared/ui/use-focus-after";
import { canEdit, isPlausibleDay, type SaleDetail } from "../domain/sale";
import { createSaleAction, editSaleAction } from "../server/actions";
import { ReloadPage, SaleNotFound } from "./sale-missing";

/** Cria um orçamento ou altera uma encomenda que ainda não foi entregue. */
export function SaleForm({ sale: loaded }: { sale?: SaleDetail }) {
  const { latest, knows } = useWorkspace();
  // Fixa a versão aberta: é ela que a pessoa está editando.
  const [sale] = useState(() => loaded && latest(loaded));
  if (sale && !canEdit(sale)) return <SaleNotFound />;
  if (sale && !knows(sale)) return <ReloadPage />;
  return <Form sale={sale} />;
}

function Form({ sale }: { sale: SaleDetail | undefined }) {
  const router = useRouter();
  const { coverIndex, figuresOf, keepSale } = useWorkspace();
  const [deckName, setDeckName] = useState(sale?.deckName ?? "");
  const [customer, setCustomer] = useState(sale?.customer ?? "");
  const [dueOn, setDueOn] = useState(sale?.dueOn ?? "");
  const [price, setPrice] = useState(centsToInput(sale?.priceCents ?? null));
  const [notes, setNotes] = useState(sale?.notes ?? "");
  const [list, setList] = useState(sale?.list ?? emptyList);
  // Só o que a pessoa preenche: serve para saber se há algo a perder.
  const content = JSON.stringify([deckName, customer, dueOn, price, notes, list.text, list.choices]);
  const [initialContent] = useState(content);
  const [submitted, setSubmitted] = useState(false);
  const [progress, setProgress] = useState<"editing" | "saving" | "saved">("editing");
  const [failure, setFailure] = useState<string | null>(null);
  /** A mesma em todas as tentativas, para o servidor não criar a venda duas vezes. */
  const [creationKey] = useState(() => crypto.randomUUID());

  const focusAfter = useFocusAfter();
  const failureMessage = useRef<HTMLParagraphElement>(null);
  /** A pessoa pode ter saído enquanto salvava: não a puxa de volta. */
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  useEffect(() => {
    if (failure) failureMessage.current?.focus(); // o formulário travado perdeu o foco
  }, [failure]);

  const priceCents = parseReais(price);
  const cover = findCover(deckName, list.cards, coverIndex);
  const { costCents, profitCents } = figuresOf({ list, soldCostCents: null, priceCents: priceCents ?? 0 });
  const errors = {
    deckName: deckName.trim() ? null : "Dê um nome ao deck.",
    price: priceCents === null ? "Informe o valor no formato 289,90." : null,
    dueOn: dueOn && !isPlausibleDay(dueOn) ? "Confira o ano." : null,
  };

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (progress !== "editing") return;
    if (errors.deckName || errors.dueOn || priceCents === null) {
      // Espera os erros aparecerem para levar o foco ao primeiro.
      const form = event.currentTarget;
      focusAfter(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setProgress("saving");
    setFailure(null);
    const input = {
      deckName,
      customer,
      dueOn: dueOn || null,
      priceCents,
      notes,
      list: { text: list.text, choices: list.choices },
    };
    const result = await send(
      sale ? editSaleAction({ id: sale.id, version: sale.version }, input) : createSaleAction(creationKey, input),
    );
    if (!result.ok) {
      setProgress("editing");
      setFailure(result.error);
      return;
    }
    setProgress("saved");
    keepSale(result.value);
    if (open.current) router.push(`/vendas/${result.value.id}`);
  }

  return (
    <section className={pageClass} style={toneStyle(toneOf(cover))}>
      <BackLink href={sale ? `/vendas/${sale.id}` : "/vendas"}>
        {sale ? `Venda ${sale.id}` : "Todas as vendas"}
      </BackLink>
      <PageHeader
        title={sale ? "Editar venda" : "Nova venda"}
        description={sale ? undefined : "Começa como orçamento. Dá para mudar tudo até a entrega."}
      />
      <form
        onSubmit={handleSubmit}
        noValidate
        inert={progress !== "editing"}
        className="grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_380px]"
      >
        <div className="grid content-start gap-5 sm:grid-cols-2">
          <FormField
            label="Nome do deck"
            hint="O Pokémon do nome ilustra a venda."
            error={submitted ? errors.deckName : null}
            className="sm:col-span-2"
          >
            {(props) => (
              <input
                {...props}
                value={deckName}
                onChange={(event) => setDeckName(event.target.value)}
                maxLength={100}
                autoComplete="off"
                className="field w-full"
              />
            )}
          </FormField>
          <FormField label="Cliente" hint="Opcional. Só o nome já basta.">
            {(props) => (
              <input
                {...props}
                value={customer}
                onChange={(event) => setCustomer(event.target.value)}
                maxLength={100}
                autoComplete="off"
                className="field w-full"
              />
            )}
          </FormField>
          <FormField label="Entregar até" hint="Opcional." error={submitted ? errors.dueOn : null}>
            {(props) => (
              <input
                {...props}
                type="date"
                value={dueOn}
                onChange={(event) => setDueOn(event.target.value)}
                className="field w-full"
              />
            )}
          </FormField>
          <FormField label="Valor da venda, em reais" error={submitted ? errors.price : null}>
            {(props) => (
              <input
                {...props}
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                inputMode="decimal"
                className="field w-full tabular-nums"
              />
            )}
          </FormField>
          <FormField label="Observações" className="sm:col-span-2">
            {(props) => (
              <textarea
                {...props}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
                maxLength={1000}
                className="field w-full py-3"
              />
            )}
          </FormField>
          <div className="sm:col-span-2">
            <ListImport list={list} onChange={setList} />
          </div>
        </div>
        {/* No celular a cena sobe para o topo, junto do nome; no computador acompanha a rolagem ao lado. */}
        <div className="contents xl:sticky xl:top-6 xl:block xl:space-y-6 xl:self-start">
          <Scene className="order-first min-h-60">
            <DeckArt cover={cover} />
          </Scene>
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-y-1.5 tabular-nums [&_dd]:text-right [&_dd]:font-semibold">
              <dt>Custo das cartas</dt>
              <dd>{costCents === null ? "Incompleto" : formatCents(costCents)}</dd>
              <dt>Lucro previsto</dt>
              <dd className={priceCents !== null && profitCents !== null && profitCents < 0 ? "text-danger" : ""}>
                {profitCents === null || priceCents === null ? "Indefinido" : formatCents(profitCents)}
              </dd>
            </dl>
            {costCents === null && list.text.trim() && (
              <div className="panel-warning">
                <p>Dá para salvar assim. Só a entrega exige todas as cartas definidas.</p>
              </div>
            )}
            {failure && (
              <p ref={failureMessage} tabIndex={-1} role="alert" className="panel-danger">
                {failure} O que você digitou continua aqui.
              </p>
            )}
            <div className="flex gap-2">
              <button type="submit" disabled={progress !== "editing"} className="btn-primary flex-1">
                {progress !== "editing" ? "Salvando" : sale ? "Salvar alterações" : "Salvar orçamento"}
              </button>
              <Link href={sale ? `/vendas/${sale.id}` : "/vendas"} className="btn-secondary">
                Cancelar
              </Link>
            </div>
          </div>
        </div>
      </form>
      <UnsavedGuard active={content !== initialContent && progress !== "saved"} />
    </section>
  );
}
