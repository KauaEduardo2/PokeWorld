"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { filterCards } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { tones } from "@/modules/example/data";
import { useExample } from "@/modules/example/store";
import { centsToInput, formatCents, parseReais } from "@/shared/money";
import { SearchField } from "@/shared/ui/filters";
import { FormField } from "@/shared/ui/form-field";
import { Scene } from "@/shared/ui/scene";
import { toneStyle } from "@/shared/ui/tone";
import { coverOptions, DECK_SIZE, resolveCards, setQuantity, type Deck, type DeckCard } from "../domain/deck";
import { DeckArt } from "./deck-art";
import { DeckIssues } from "./deck-issues";

export type DeckDraft = Pick<Deck, "cards" | "pendingLines" | "originalList"> & Partial<Deck>;

export function DeckEditor({ draft }: { draft: DeckDraft }) {
  const router = useRouter();
  const { cards: catalog, cardIndex, marks, summaryOf, saveDeck } = useExample();
  const [name, setName] = useState(draft.name ?? "");
  const [price, setPrice] = useState(centsToInput(draft.priceCents ?? null));
  const [cards, setCards] = useState<DeckCard[]>(draft.cards);
  const [pendingLines, setPendingLines] = useState(draft.pendingLines);
  const [coverId, setCoverId] = useState(draft.coverCardId ?? null);
  const [toneKey, setToneKey] = useState(() => Object.keys(tones).find((key) => tones[key]?.sky === draft.tone?.sky) ?? "nevoa");
  const [search, setSearch] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  /** Ao remover uma linha, o botão usado some junto; o foco vai para o título da lista. */
  const cardsTitle = useRef<HTMLHeadingElement>(null);
  const changeQuantity = (cardId: string, quantity: number) => {
    setCards((current) => setQuantity(current, cardId, quantity));
    if (quantity <= 0) cardsTitle.current?.focus();
  };
  const resolvePending = (position: number) => {
    setPendingLines((current) => current.filter((_, other) => other !== position));
    cardsTitle.current?.focus();
  };

  const covers = coverOptions(cards, cardIndex);
  const cover = covers.find((card) => card.id === coverId) ?? covers[0];
  const tone = tones[toneKey]!;
  const priceCents = parseReais(price);
  const summary = summaryOf({ cards, pendingLines, priceCents: priceCents ?? 0 });
  const found = search.trim() ? filterCards(catalog, { search, set: "", category: "", situation: "" }, marks).slice(0, 8) : [];
  const errors = {
    name: name.trim() ? null : "Dê um nome ao deck.",
    price: priceCents === null ? "Informe o preço no formato 289,90." : null,
    cards: cover ? null : "Inclua pelo menos um Pokémon, que será a capa.",
  };

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (errors.name || priceCents === null || !cover) {
      // Espera os erros aparecerem para levar o foco ao primeiro.
      const form = event.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"], #deck-cards-error')?.focus());
      return;
    }
    setSaving(true); // um segundo clique criaria outro deck
    const { sky, hill, ground, ink } = tone;
    const slug = saveDeck(
      { name: name.trim(), priceCents, cards, pendingLines, coverCardId: cover.id, tone: { sky, hill, ground, ink }, originalList: draft.originalList },
      draft.slug,
    );
    router.push(`/decks/${slug}`);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_380px]" style={toneStyle(tone)}>
      <div className="space-y-8">
        <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
          <FormField label="Nome" error={submitted ? errors.name : null}>
            {(props) => <input {...props} value={name} onChange={(event) => setName(event.target.value)} maxLength={100} className="field w-full" />}
          </FormField>
          <FormField label="Preço de venda, em reais" error={submitted ? errors.price : null}>
            {(props) => <input {...props} value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" className="field w-full tabular-nums" />}
          </FormField>
        </div>

        <section>
          <h2 ref={cardsTitle} tabIndex={-1} className="mb-3 text-xl font-semibold">
            Cartas <span className="font-normal text-ink-soft tabular-nums">{summary.size} de {DECK_SIZE}</span>
          </h2>
          <SearchField label="Incluir carta" defaultValue="" onChange={setSearch} />
          {search.trim() && (
            <ul className="mt-3 grid gap-1 sm:grid-cols-2" aria-label="Cartas encontradas">
              {found.map((card) => (
                <li key={card.id}>
                  <button
                    type="button"
                    onClick={() => setCards((current) => setQuantity(current, card.id, (current.find((line) => line.cardId === card.id)?.quantity ?? 0) + 1))}
                    className="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-2xl px-2 py-1.5 text-left transition-colors hover:bg-sky/60"
                  >
                    <span className="w-9 shrink-0">
                      <CardImage card={card} />
                    </span>
                    <span>
                      <span className="sr-only">Incluir </span>
                      <span className="font-semibold">{card.name}</span>
                      <span className="block text-sm text-ink-soft">
                        {card.setCode} {card.number}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {found.length === 0 && <li className="text-ink-soft">Nenhuma carta encontrada.</li>}
            </ul>
          )}
          {submitted && errors.cards && (
            <p id="deck-cards-error" role="alert" tabIndex={-1} className="mt-3 text-danger">
              {errors.cards}
            </p>
          )}
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {resolveCards(cards, cardIndex).map(({ card, quantity }) => (
              <li key={card.id} className="flex items-center gap-3 py-2">
                <span className="w-9 shrink-0">
                  <CardImage card={card} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{card.name}</span>
                  <span className="block text-sm text-ink-soft">
                    {card.setCode} {card.number}
                    <span className="max-sm:hidden">, {card.costCents === null ? "sem custo" : `${formatCents(card.costCents)} cada`}</span>
                  </span>
                </span>
                <Stepper label={card.name} quantity={quantity} onChange={(next) => changeQuantity(card.id, next)} />
              </li>
            ))}
            {cards.length === 0 && <li className="py-6 text-ink-soft">Busque uma carta acima para começar.</li>}
          </ul>
          {pendingLines.length > 0 && (
            <div className="mt-5">
              <h3 className="font-semibold">Linhas sem carta definida</h3>
              <ul>
                {pendingLines.map((line, position) => (
                  <li key={`${position}-${line}`} className="flex items-center justify-between gap-4">
                    <span>{line}</span>
                    <button type="button" onClick={() => resolvePending(position)} className="text-link min-h-11">
                      Já resolvi<span className="sr-only">: {line}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <div className="space-y-6 xl:sticky xl:top-6 xl:self-start">
        <Scene className="min-h-60">{cover && <DeckArt deck={{ coverCardId: cover.id }} cards={cardIndex} />}</Scene>
        {covers.length > 0 && (
          <FormField label="Carta de capa">
            {(props) => (
              <select {...props} value={cover?.id} onChange={(event) => setCoverId(event.target.value)} className="field w-full">
                {covers.map((card) => (
                  <option key={card.id} value={card.id}>
                    {card.name}
                  </option>
                ))}
              </select>
            )}
          </FormField>
        )}
        <fieldset>
          <legend className="mb-1.5 font-medium">Cor</legend>
          <div className="flex gap-2">
            {Object.entries(tones).map(([key, option]) => (
              <label
                key={key}
                style={{ background: option.ground }}
                className="grid size-12 cursor-pointer place-items-center rounded-full border-4 border-paper outline-2 outline-transparent transition-[outline-color] has-checked:outline-ink has-focus-visible:outline-4"
              >
                <input type="radio" name="tone" value={key} checked={key === toneKey} onChange={() => setToneKey(key)} className="sr-only" />
                <span className="sr-only">{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <dl className="grid grid-cols-2 gap-y-1 tabular-nums [&_dd]:text-right [&_dd]:font-semibold">
          <dt>{summary.costCents === null ? "Custo até agora" : "Custo"}</dt>
          <dd>{formatCents(summary.partialCostCents)}</dd>
          <dt>Margem</dt>
          <dd>{summary.marginCents === null || priceCents === null ? "Indefinida" : formatCents(summary.marginCents)}</dd>
        </dl>
        {cards.length > 0 && <DeckIssues deck={{ pendingLines }} summary={summary} />}
        <div className="flex gap-2">
          <button type="submit" disabled={saving} className="btn-primary flex-1">
            Salvar deck
          </button>
          <Link href={draft.slug ? `/decks/${draft.slug}` : "/decks"} className="btn-secondary">
            Cancelar
          </Link>
        </div>
      </div>
    </form>
  );
}

function Stepper({ label, quantity, onChange }: { label: string; quantity: number; onChange: (quantity: number) => void }) {
  const button = "size-11 cursor-pointer rounded-full text-xl transition-colors hover:bg-sky";
  return (
    <span className="flex shrink-0 items-center">
      <button type="button" className={button} onClick={() => onChange(quantity - 1)} aria-label={quantity === 1 ? `Remover ${label}` : `Diminuir ${label}`}>
        −
      </button>
      <span role="status" aria-label={`Quantidade de ${label}: ${quantity}`} className="w-7 text-center font-semibold tabular-nums">
        {quantity}
      </span>
      <button type="button" className={button} onClick={() => onChange(quantity + 1)} aria-label={`Aumentar ${label}`}>
        +
      </button>
    </span>
  );
}
