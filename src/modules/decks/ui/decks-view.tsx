"use client";

import Link from "next/link";
import { useExample } from "@/modules/example/store";
import { formatCents } from "@/shared/money";
import { ResultCount, SearchField, SelectField } from "@/shared/ui/filters";
import { EmptyState, PageHeader, pageClass } from "@/shared/ui/page";
import { Scene } from "@/shared/ui/scene";
import { toneStyle } from "@/shared/ui/tone";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import { deckSorts, hasIssues, listDecks } from "../domain/deck";
import { DeckArt } from "./deck-art";

const keys = ["busca", "situacao", "ordem"] as const;

export function DecksView() {
  const { decks, cardIndex, summaryOf, soldThisMonth } = useExample();
  const { values, set, clear, active, resetCount } = useUrlFilters(keys);
  const rows = listDecks(
    decks.map((deck) => ({ deck, summary: summaryOf(deck), sold: soldThisMonth(deck.slug) })),
    { search: values.busca, situation: values.situacao, sort: values.ordem },
  );

  return (
    <section className={pageClass}>
      <PageHeader title="Decks">
        <Link href="/decks/importar" className="btn-secondary">
          Importar lista
        </Link>
        <Link href="/decks/novo" className="btn-primary">
          Novo deck
        </Link>
      </PageHeader>
      <div className="flex flex-wrap gap-3">
        <SearchField key={resetCount} label="Buscar deck" defaultValue={values.busca} onChange={(value) => set("busca", value)} />
        <SelectField label="Situação" value={values.situacao} onChange={(value) => set("situacao", value)} options={[["", "Todos"], ["pronto", "Prontos para vender"], ["com-aviso", "Com aviso"]]} />
        <SelectField label="Ordenar por" value={values.ordem || "vendidos"} onChange={(value) => set("ordem", value)} options={Object.entries(deckSorts)} />
      </div>
      <div className="mt-3 mb-4">
        <ResultCount count={rows.length} one="deck" many="decks" onClear={active ? clear : undefined} />
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Nenhum deck com esses filtros" />
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {rows.map(({ deck, summary, sold }) => (
            <li key={deck.slug} style={toneStyle(deck.tone)} className="relative">
              <Scene className="flex min-h-84 items-end p-6 md:min-h-72">
                <DeckArt deck={deck} cards={cardIndex} />
                {/* Sem `relative`: a área clicável do link precisa cobrir a cena inteira. */}
                <div className="z-10 max-md:w-full">
                  <h2 className="max-w-64 text-2xl font-semibold tracking-tight">
                    {/* O link cobre o bloco inteiro, mas o nome acessível é só o do deck. */}
                    <Link href={`/decks/${deck.slug}`} className="after:absolute after:inset-0 after:rounded-[28px]">
                      {deck.name}
                    </Link>
                  </h2>
                  <p className="mt-1 text-tone">{sold === 1 ? "1 vendido" : `${sold} vendidos`} neste mês</p>
                  <dl className="mt-4 flex gap-5 whitespace-nowrap [&_dd]:font-semibold [&_dd]:tabular-nums [&_dt]:text-sm [&_dt]:text-tone">
                    <div>
                      <dt>Custo</dt>
                      <dd>{summary.costCents === null ? "Incompleto" : formatCents(summary.costCents)}</dd>
                    </div>
                    <div>
                      <dt>Preço</dt>
                      <dd>{formatCents(deck.priceCents)}</dd>
                    </div>
                    <div>
                      <dt>Margem</dt>
                      <dd>{summary.marginCents === null ? "Indefinida" : formatCents(summary.marginCents)}</dd>
                    </div>
                  </dl>
                </div>
                {hasIssues(deck, summary) && (
                  <p className="absolute top-5 left-5 z-10 rounded-full bg-[#fff3dc] px-3 py-1 text-sm font-semibold text-[#5c3d00]">Com aviso</p>
                )}
              </Scene>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
