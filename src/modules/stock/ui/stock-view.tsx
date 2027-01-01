"use client";

import { useMemo, useState } from "react";
import { setNames } from "@/modules/catalog/domain/card";
import { CategoryTabs } from "@/modules/catalog/ui/category-tabs";
import { cardDemands, noDemand } from "@/modules/sales/domain/demand";
import type { SalePick } from "@/modules/sales/domain/picking";
import { useWorkspace } from "@/modules/workspace/store";
import { ResultCount, SearchField, SelectField } from "@/shared/ui/filters";
import { EmptyState, pageClass } from "@/shared/ui/page";
import { ShowMore } from "@/shared/ui/show-more";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import { boxCards, copiesOf, filterStock, orders, situations, stockTotals } from "../domain/stock";
import { AddCards } from "./add-cards";
import { HistoryDialog, StockCardDialog } from "./dialogs";
import { StockCard } from "./stock-card";
import { StockScene } from "./stock-scene";
import { StockTabs } from "./stock-tabs";
import { useStock, type StockData } from "@/modules/workspace/use-stock";

const keys = ["modo", "busca", "expansao", "categoria", "situacao", "ordem"] as const;
/** No catálogo inteiro, a ordem natural é a das expansões. */
const addingOrders = [["", "Por expansão"], ...orders.filter(([key]) => key === "mais" || key === "nome")] as const;

/** As cartas que a pessoa tem em casa. "Adicionar" mostra o catálogo inteiro, com as mesmas quantidades. */
export function StockView({ data, picks }: { data: StockData; picks: readonly SalePick[] }) {
  const { cards, cardIndex, sales, marks, neededCopies } = useWorkspace();
  const stock = useStock(data);
  const demands = useMemo(() => cardDemands(sales, picks), [sales, picks]);
  const demandOf = (cardId: string) => demands.get(cardId) ?? noDemand;
  const { values, set, remove, query, resetCount } = useUrlFilters(keys);
  const [openId, setOpenId] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  /** Quem veio do botão da caixa vazia, que some, continua no campo. */
  const [startedEmpty, setStartedEmpty] = useState(false);
  const adding = values.modo === "adicionar";
  const filtered = Boolean(values.busca || values.expansao || values.categoria || (values.situacao && !adding));

  // A lista e a ordem valem até o filtro mudar: somar ou zerar uma carta não a tira do lugar debaixo do cursor.
  // Dados novos do servidor também a refazem, menos com um erro à vista: a carta dele poderia sumir.
  const { loadedAt } = data;
  const [arranged, setArranged] = useState({ query, loadedAt, stock: stock.index });
  if (arranged.query !== query || (arranged.loadedAt !== loadedAt && stock.errors.size === 0))
    setArranged({ query, loadedAt, stock: stock.index });
  const found = useMemo(
    () =>
      filterStock(
        cards,
        new Map([...stock.index, ...arranged.stock]),
        neededCopies,
        demands,
        {
          search: values.busca,
          set: values.expansao,
          category: values.categoria,
          situation: values.situacao,
          order: values.ordem,
        },
        { all: adding },
      ),
    [
      cards,
      stock.index,
      arranged.stock,
      neededCopies,
      demands,
      values.busca,
      values.expansao,
      values.categoria,
      values.situacao,
      values.ordem,
      adding,
    ],
  );
  const sets = useMemo(
    () => [["", "Todas"] as const, ...setNames(cards).map((name) => [name, name] as const)],
    [cards],
  );

  const box = boxCards(cards, stock.index);
  const star = box.find((card) => card.pokemonId !== null);
  const totals = stockTotals(stock.index);
  const open = cardIndex.get(openId ?? "");

  function startAdding() {
    setStartedEmpty(true);
    set("modo", "adicionar");
  }

  return (
    <section className={pageClass} style={toneStyle(toneOf(star))}>
      <StockScene totals={totals} box={box} star={star} compact={adding} onOpenHistory={() => setHistory(true)} />

      <StockTabs stock={{ mode: values.modo, onChange: (mode) => set("modo", mode) }} />

      {adding && <AddCards stock={stock} focused={startedEmpty} />}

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
          options={sets}
          short
        />
        {!adding && (
          <SelectField
            label="Mostrar"
            value={values.situacao}
            onChange={(value) => set("situacao", value)}
            options={situations}
          />
        )}
        <SelectField
          label="Ordem"
          value={adding && values.ordem === "expansao" ? "" : values.ordem}
          onChange={(value) => set("ordem", value)}
          options={adding ? addingOrders : orders}
        />
      </div>
      <div className="mt-3 mb-8 flex flex-wrap items-center gap-x-5">
        <CategoryTabs
          label="Tipo de carta"
          value={values.categoria}
          onChange={(key) => set("categoria", key)}
          className="-ml-1"
        />
        <ResultCount
          count={found.length}
          one="carta diferente"
          many="cartas diferentes"
          onClear={filtered ? () => remove("busca", "expansao", "categoria", "situacao") : undefined}
        />
      </div>

      {found.length > 0 ? (
        <ShowMore key={query} items={found} step={48}>
          {(visible) => (
            <ul className="-mb-8 grid grid-cols-2 gap-x-6 pr-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {visible.map((card) => (
                <StockCard
                  key={card.id}
                  card={card}
                  stock={stock}
                  demand={demandOf(card.id)}
                  before={copiesOf(arranged.stock, card.id)}
                  marks={marks}
                  fade={!adding}
                  onOpen={() => setOpenId(card.id)}
                />
              ))}
            </ul>
          )}
        </ShowMore>
      ) : values.situacao === "faltam" && !adding ? (
        <EmptyState title="Não falta nenhuma carta para as encomendas" />
      ) : values.situacao === "vender" && !adding ? (
        <EmptyState title="Nenhuma carta para vender com esses filtros" />
      ) : filtered || adding ? (
        <EmptyState title="Nenhuma carta com esses filtros" />
      ) : (
        <EmptyState title="Sua caixa está vazia">
          <p className="text-ink-soft">Comece pelas cartas que estão na sua mão.</p>
          <button type="button" onClick={startAdding} className="btn-primary">
            Adicionar cartas
          </button>
        </EmptyState>
      )}

      {history && <HistoryDialog revision={stock.revision} onClose={() => setHistory(false)} />}
      {open && <StockCardDialog card={open} stock={stock} demand={demandOf(open.id)} onClose={() => setOpenId(null)} />}
    </section>
  );
}
