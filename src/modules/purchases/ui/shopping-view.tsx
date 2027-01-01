"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { setNames, type Card } from "@/modules/catalog/domain/card";
import { CategoryTabs } from "@/modules/catalog/ui/category-tabs";
import { exportDeckList } from "@/modules/decks/domain/export-list";
import type { SalePick } from "@/modules/sales/domain/picking";
import type { Sale } from "@/modules/sales/domain/sale";
import { copiesOf, sparePrints } from "@/modules/stock/domain/stock";
import { StockTabs } from "@/modules/stock/ui/stock-tabs";
import { useSavedStock, type StockData } from "@/modules/workspace/use-stock";
import type { WishlistCard } from "@/modules/wishlist/domain/wishlist";
import { useWorkspace } from "@/modules/workspace/store";
import { CopyDialog } from "@/shared/ui/copy-dialog";
import { ResultCount, SearchField, SelectField } from "@/shared/ui/filters";
import { EmptyState, pageClass } from "@/shared/ui/page";
import { ShowMore } from "@/shared/ui/show-more";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { UnsavedGuard } from "@/shared/ui/unsaved-guard";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import type { DraftLine } from "../domain/purchase";
import {
  filterShopping,
  salesToBuyFor,
  shoppingList,
  shoppingOrders,
  shoppingTotals,
  withChosen,
  type ShoppingItem,
} from "../domain/shopping";
import { DraftBar } from "./draft-bar";
import { PurchasesDialog } from "./purchases-dialog";
import { ReviewDialog } from "./review-dialog";
import { ShopScene } from "./shop-scene";
import { ShoppingCard, ShoppingCardDialog } from "./shopping-card";
import { ShoppingImage } from "./shopping-image";
import { usePurchase } from "./use-purchase";

const keys = ["busca", "expansao", "categoria", "ordem", "orcamentos"] as const;
const SHELF = 3;

type OpenDialog =
  { kind: "review" } | { kind: "history" } | { kind: "card"; cardId: string } | { kind: "copy"; text: string };

/** O que falta comprar para as encomendas, e o registro do que foi comprado. */
export function ShoppingView({ data, picks }: { data: StockData; picks: readonly SalePick[] }) {
  const { cards, cardIndex, sales, marks, neededCopies } = useWorkspace();
  const { index: stock, keep } = useSavedStock(data);
  const { values, set, remove, query, resetCount } = useUrlFilters(keys);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const closeDialog = () => setDialog(null);
  const purchase = usePurchase({ keepStock: keep, onSaved: closeDialog });
  const { draft, notice } = purchase;
  const [copied, setCopied] = useState(false);
  const [picture, setPicture] = useState<WishlistCard[] | null>(null);
  // A imagem fica no endereço, como na Wishlist: o "voltar" do navegador retorna à lista.
  const imageOpen = useSearchParams().has("imagem");
  const noticeBox = useRef<HTMLDivElement>(null);
  /** Recebe o foco quando o botão clicado some sem deixar outro no lugar. */
  const results = useRef<HTMLDivElement>(null);

  // O botão que gravou some junto com a janela: o foco vai para o aviso, que diz o que aconteceu.
  useEffect(() => {
    if (notice) noticeBox.current?.focus();
  }, [notice]);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2_500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const withQuotes = values.orcamentos === "1";
  const items = useMemo(
    () => withChosen(shoppingList(sales, picks, stock, cardIndex, withQuotes), draft.keys(), cardIndex),
    [sales, picks, stock, cardIndex, withQuotes, draft],
  );
  const position = useMemo(() => new Map(cards.map((card, place) => [card.id, place])), [cards]);
  const found = useMemo(
    () =>
      filterShopping(
        items,
        { search: values.busca, set: values.expansao, category: values.categoria, order: values.ordem },
        position,
      ),
    [items, values.busca, values.expansao, values.categoria, values.ordem, position],
  );
  const sets = useMemo(
    () => [["", "Todas"] as const, ...setNames(items.map(({ card }) => card)).map((name) => [name, name] as const)],
    [items],
  );

  const toBuy = found.filter(({ missing }) => missing > 0);
  const priciest = toBuy
    .map(({ card }) => card)
    .filter((card) => !card.basicEnergy)
    .toSorted((a, b) => b.costCents - a.costCents);
  const star = priciest.find((card) => card.pokemonId !== null);
  const quotes = sales.filter(({ status }) => status === "quote").length;
  const incomplete = salesToBuyFor(sales, withQuotes).filter(
    ({ list }) => list !== null && list.pendingLines.length > 0,
  );
  const filtered = Boolean(values.busca || values.expansao || values.categoria);
  const opened = dialog?.kind === "card" ? items.find(({ card }) => card.id === dialog.cardId) : undefined;
  // Só as que há no estoque: procurar no catálogo inteiro, por carta e a cada tecla, sairia caro.
  const owned = useMemo(() => cards.filter((card) => copiesOf(stock, card.id) > 0), [cards, stock]);
  const sparesOf = (card: Card) => sparePrints(card, owned, stock, neededCopies);
  const guard = <UnsavedGuard active={draft.size > 0} />;

  if (imageOpen && picture) {
    return (
      <>
        {guard}
        <ShoppingImage cards={picture} />
      </>
    );
  }

  function changeLine({ card, missing }: ShoppingItem, line: DraftLine | null) {
    // Se só estava na lista por estar marcada, a carta sai junto com o botão.
    if (!line && missing === 0) results.current?.focus();
    purchase.change(card.id, line);
  }
  function clearDraft() {
    purchase.clear();
    results.current?.focus();
  }

  const buyList = () => toBuy.map(({ card, missing }) => ({ card, quantity: missing }));
  async function copy() {
    const text = exportDeckList(buyList());
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setDialog({ kind: "copy", text }); // sem permissão ou fora de HTTPS: a pessoa copia da janela
    }
  }
  function draw() {
    setPicture(buyList());
    const params = new URLSearchParams(window.location.search);
    params.set("imagem", "");
    window.history.pushState(null, "", `?${params}`);
  }

  return (
    <section className={pageClass} style={toneStyle(toneOf(star))}>
      {guard}
      <ShopScene
        totals={shoppingTotals(toBuy)}
        shelf={priciest.slice(0, SHELF)}
        star={star}
        marked={new Set(draft.keys())}
        filtered={filtered}
      >
        <button
          type="button"
          onClick={copy}
          disabled={toBuy.length === 0}
          className="btn-secondary disabled:cursor-not-allowed disabled:text-ink-soft"
        >
          {copied ? "✓ Lista copiada" : "Copiar lista"}
        </button>
        <button
          type="button"
          onClick={draw}
          disabled={toBuy.length === 0}
          className="btn-secondary disabled:cursor-not-allowed disabled:text-ink-soft"
        >
          Gerar imagem
        </button>
        <button type="button" onClick={() => setDialog({ kind: "history" })} className="btn-secondary">
          Compras feitas
        </button>
        <span role="status" className="sr-only">
          {copied && "Lista copiada."}
        </span>
      </ShopScene>

      <StockTabs />

      {notice && (
        <div ref={noticeBox} tabIndex={-1} role="status" className="panel-success mb-5 outline-none">
          <strong className="font-semibold">{notice.title}</strong> {notice.text}{" "}
          <button
            type="button"
            onClick={() => setDialog({ kind: "history" })}
            className="text-link min-h-11 font-semibold"
          >
            Ver compras
          </button>
        </div>
      )}
      {incomplete.length > 0 && <IncompleteNotice sales={incomplete} />}
      {draft.size > 0 && <DraftBar draft={draft} onClear={clearDraft} onReview={() => setDialog({ kind: "review" })} />}

      <div className="flex flex-wrap items-end gap-3">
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
        <SelectField
          label="Ordem"
          value={values.ordem}
          onChange={(value) => set("ordem", value)}
          options={shoppingOrders}
        />
        {(quotes > 0 || withQuotes) && (
          <button
            type="button"
            aria-pressed={withQuotes}
            onClick={() => set("orcamentos", withQuotes ? "" : "1")}
            className="btn-secondary gap-2"
          >
            {withQuotes && <span aria-hidden="true">✓</span>}
            Incluir orçamentos ({quotes})
          </button>
        )}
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
          onClear={filtered ? () => remove("busca", "expansao", "categoria") : undefined}
        />
      </div>

      <div ref={results} tabIndex={-1} role="group" aria-label="Cartas para comprar" className="outline-none">
        {found.length > 0 ? (
          <ShowMore key={query} items={found} step={48}>
            {(visible) => (
              <ul className="grid grid-cols-2 gap-x-6 gap-y-10 pr-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {visible.map((item) => (
                  <ShoppingCard
                    key={item.card.id}
                    item={item}
                    spares={sparesOf(item.card)}
                    marks={marks}
                    line={draft.get(item.card.id)}
                    onChange={(line) => changeLine(item, line)}
                    onOpen={() => setDialog({ kind: "card", cardId: item.card.id })}
                  />
                ))}
              </ul>
            )}
          </ShowMore>
        ) : filtered ? (
          <EmptyState title="Nenhuma carta com esses filtros" />
        ) : (
          <EmptyState title="Não falta comprar nada">
            <p className="text-ink-soft">
              {withQuotes || quotes === 0
                ? "O estoque cobre as encomendas."
                : "O estoque cobre os decks em montagem. Orçamentos ficam fora até você incluí-los."}
            </p>
          </EmptyState>
        )}
      </div>

      {dialog?.kind === "review" && (
        <ReviewDialog draft={draft} onChange={purchase.change} onRegister={purchase.register} onClose={closeDialog} />
      )}
      {dialog?.kind === "history" && <PurchasesDialog onUndo={purchase.undo} onClose={closeDialog} />}
      {dialog?.kind === "copy" && <CopyDialog label="Lista de compras" text={dialog.text} onClose={closeDialog} />}
      {opened && <ShoppingCardDialog item={opened} spares={sparesOf(opened.card)} onClose={closeDialog} />}
    </section>
  );
}

function IncompleteNotice({ sales }: { sales: readonly Sale[] }) {
  return (
    <p className="panel-warning mb-5">
      Lista incompleta: há linha sem carta definida em{" "}
      {sales.map((sale, place) => (
        <span key={sale.id}>
          {place > 0 && ", "}
          <Link href={`/vendas/${sale.id}`} className="font-semibold underline underline-offset-4">
            {sale.deckName}
          </Link>
        </span>
      ))}
      .
    </p>
  );
}
