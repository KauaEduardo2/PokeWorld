"use client";

import Link from "next/link";
import { useState } from "react";
import { ligaPokemonLink } from "@/integrations/liga-pokemon";
import { useWorkspace } from "@/modules/workspace/store";
import { Dialog } from "@/shared/ui/dialog";
import { ResultCount, SearchField, SelectField } from "@/shared/ui/filters";
import { EmptyState, pageClass } from "@/shared/ui/page";
import { ShowMore } from "@/shared/ui/show-more";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import { categories, categoryLabels, filterCards, isInRotation, showcaseOf, type Card } from "../domain/card";
import { CardImage } from "./card-image";
import { CardsScene } from "./cards-scene";
import { CostInput } from "./cost-input";

const keys = ["busca", "expansao", "categoria", "situacao"] as const;

export function CardsView() {
  const { cards, marks, neededCards, setCardCost } = useWorkspace();
  const { values, set, clear, active, query, resetCount } = useUrlFilters(keys);
  const [openId, setOpenId] = useState<string | null>(null);

  const found = filterCards(cards, { search: values.busca, set: values.expansao, category: values.categoria, situation: values.situacao }, marks, neededCards);
  const sets = [...new Set(cards.map((card) => card.set))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const standard = cards.filter((card) => card.standardCost && neededCards.has(card.id)).length;
  const open = cards.find((card) => card.id === openId);
  const showcase = showcaseOf(found);

  return (
    <section className={pageClass} style={toneStyle(toneOf(showcase[0]))}>
      <CardsScene
        showcase={showcase}
        pending={standard}
        onlyPending={values.situacao === "padrao-em-aberto"}
        onTogglePending={() => set("situacao", values.situacao === "padrao-em-aberto" ? "" : "padrao-em-aberto")}
      />
      <div className="flex flex-wrap gap-3">
        <SearchField key={resetCount} label="Buscar por nome, sigla ou número" defaultValue={values.busca} onChange={(value) => set("busca", value)} />
        <SelectField label="Expansão" value={values.expansao} onChange={(value) => set("expansao", value)} options={[["", "Todas"], ...sets.map((name) => [name, name] as const)]} />
        <SelectField label="Tipo" value={values.categoria} onChange={(value) => set("categoria", value)} options={[["", "Todos"], ...categories.map((key) => [key, categoryLabels[key]] as const)]} />
        <SelectField label="Situação" value={values.situacao} onChange={(value) => set("situacao", value)} options={[["", "Todas"], ["padrao-em-aberto", "Custo padrão nas vendas em aberto"], ["custo-padrao", "Custo padrão"], ["fora-da-rotacao", "Fora da rotação"]]} />
      </div>
      <div className="mt-3 mb-4">
        <ResultCount count={found.length} one="carta" many="cartas" onClear={active ? clear : undefined} />
      </div>
      {found.length === 0 ? (
        <EmptyState title="Nenhuma carta com esses filtros" />
      ) : (
        <ShowMore key={query} items={found} step={24}>
          {(visible) => (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {visible.map((card) => (
                <li key={card.id} className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => setOpenId(card.id)}
                    aria-label={`Ampliar ${card.name}, ${card.setCode} ${card.number}`}
                    className="block cursor-zoom-in rounded-[4.6%/3.4%] transition-transform duration-200 hover:-translate-y-1"
                  >
                    <CardImage card={card} className="shadow-md" />
                  </button>
                  <h2 className="mt-3 leading-tight font-semibold">{card.name}</h2>
                  <p className="mb-2 text-sm text-ink-soft">
                    {card.setCode} {card.number}
                    {!isInRotation(card, marks) && <span className="block text-danger">Fora da rotação</span>}
                  </p>
                  <div className="mt-auto">
                    <CostInput card={card} onSave={(cost) => setCardCost(card.id, cost)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ShowMore>
      )}
      {open && <CardDialog card={open} onClose={() => setOpenId(null)} />}
    </section>
  );
}

function CardDialog({ card, onClose }: { card: Card; onClose: () => void }) {
  const { openSalesWith, marks, setCardCost } = useWorkspace();
  const uses = openSalesWith(card.id);
  const liga = ligaPokemonLink(card);

  return (
    <Dialog label={card.name} onClose={onClose}>
      <div className="grid gap-7 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CardImage card={card} quality="high" className="mx-auto max-w-72 shadow-xl" />
        <div className="flex flex-col">
          <h2 className="text-2xl font-semibold tracking-tight">{card.name}</h2>
          {card.nameEn !== card.name && <p className="text-ink-soft">{card.nameEn}</p>}
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="text-ink-soft">Expansão</dt>
            <dd>{card.set}</dd>
            <dt className="text-ink-soft">Número</dt>
            <dd>
              {card.setCode} {card.number}
            </dd>
            <dt className="text-ink-soft">Rotação</dt>
            <dd className={isInRotation(card, marks) ? "" : "text-danger"}>
              {card.basicEnergy ? "Sempre válida" : `Marca ${card.mark ?? "ausente"}, ${isInRotation(card, marks) ? "válida" : "fora do formato"}`}
            </dd>
          </dl>
          <div className="mt-5 max-w-44">
            <p className="mb-1.5 font-medium">Custo por unidade</p>
            <CostInput card={card} onSave={(cost) => setCardCost(card.id, cost)} />
          </div>
          <a href={liga.url} target="_blank" rel="noopener noreferrer" className="btn-secondary mt-4 self-start">
            {liga.exact ? "Ver preço na Liga Pokémon" : "Buscar na Liga Pokémon"}
            <span className="sr-only"> (abre em outra aba)</span>
          </a>
          <h3 className="mt-6 mb-1 font-semibold">Vendas em aberto com esta carta</h3>
          {uses.length === 0 ? (
            <p className="text-ink-soft">Nenhuma venda em aberto usa esta carta.</p>
          ) : (
            <ul>
              {uses.map(({ sale, quantity }) => (
                <li key={sale.id}>
                  <Link href={`/vendas/${sale.id}`} className="text-link inline-flex min-h-11 items-center">
                    {quantity} em {sale.deckName}{sale.customer && `, para ${sale.customer}`}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={onClose} className="btn-secondary mt-6 self-start sm:mt-auto">
            Fechar
          </button>
        </div>
      </div>
    </Dialog>
  );
}
