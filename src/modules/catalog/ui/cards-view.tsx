"use client";

import { useState } from "react";
import { useWorkspace } from "@/modules/workspace/store";
import { ResultCount, SearchField, SelectField } from "@/shared/ui/filters";
import { EmptyState, pageClass } from "@/shared/ui/page";
import { ShowMore } from "@/shared/ui/show-more";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import { categories, categoryLabels, filterCards, isInRotation, setNames, showcaseOf, type Card } from "../domain/card";
import { CardCaption } from "./card-caption";
import { CardDialog, OpenSalesWith } from "./card-dialog";
import { CardImage } from "./card-image";
import { CardsScene } from "./cards-scene";
import { CostInput } from "./cost-input";
import { LigaLink } from "./liga-link";

const keys = ["busca", "expansao", "categoria", "situacao"] as const;

export function CardsView() {
  const { cards, marks, neededCards, setCardCost } = useWorkspace();
  const { values, set, clear, active, query, resetCount } = useUrlFilters(keys);
  const [openId, setOpenId] = useState<string | null>(null);

  const found = filterCards(
    cards,
    { search: values.busca, set: values.expansao, category: values.categoria, situation: values.situacao },
    marks,
    neededCards,
  );
  const sets = setNames(cards);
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
        <SearchField
          key={resetCount}
          label="Buscar por nome, sigla ou número"
          defaultValue={values.busca}
          onChange={(value) => set("busca", value)}
        />
        <SelectField
          label="Expansão"
          value={values.expansao}
          onChange={(value) => set("expansao", value)}
          options={[["", "Todas"], ...sets.map((name) => [name, name] as const)]}
        />
        <SelectField
          label="Tipo"
          value={values.categoria}
          onChange={(value) => set("categoria", value)}
          options={[["", "Todos"], ...categories.map((key) => [key, categoryLabels[key]] as const)]}
        />
        <SelectField
          label="Situação"
          value={values.situacao}
          onChange={(value) => set("situacao", value)}
          options={[
            ["", "Todas"],
            ["padrao-em-aberto", "Custo padrão nas vendas em aberto"],
            ["custo-padrao", "Custo padrão"],
            ["fora-da-rotacao", "Fora da rotação"],
          ]}
        />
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
                  <CardCaption card={card} marks={marks} />
                  <div className="mt-auto pt-2">
                    <CostInput card={card} onSave={(cost) => setCardCost(card.id, cost)} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ShowMore>
      )}
      {open && <CardDetails card={open} onClose={() => setOpenId(null)} />}
    </section>
  );
}

function CardDetails({ card, onClose }: { card: Card; onClose: () => void }) {
  const { marks, neededCards, setCardCost } = useWorkspace();

  return (
    <CardDialog card={card} onClose={onClose}>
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
          {card.basicEnergy
            ? "Sempre válida"
            : `Marca ${card.mark ?? "ausente"}, ${isInRotation(card, marks) ? "válida" : "fora do formato"}`}
        </dd>
      </dl>
      <div className="mt-5 max-w-44">
        <p className="mb-1.5 font-medium">Custo por unidade</p>
        <CostInput card={card} onSave={(cost) => setCardCost(card.id, cost)} />
      </div>
      <LigaLink card={card} className="btn-secondary mt-4 self-start" />
      <h3 className="mt-6 mb-1 font-semibold">Vendas em aberto com esta carta</h3>
      {neededCards.has(card.id) ? (
        <OpenSalesWith card={card} />
      ) : (
        <p className="text-ink-soft">Nenhuma venda em aberto usa esta carta.</p>
      )}
    </CardDialog>
  );
}
