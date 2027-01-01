"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { categories, type CardCategory } from "@/modules/catalog/domain/card";
import { tabClass } from "@/modules/catalog/ui/category-tabs";
import type { DeckCard } from "@/modules/decks/domain/deck";
import { sparePrints } from "@/modules/stock/domain/stock";
import { useSavedStock, type StockData } from "@/modules/workspace/use-stock";
import { send, useWorkspace } from "@/modules/workspace/store";
import { BackLink, EmptyState, pageClass } from "@/shared/ui/page";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { useFocusAfter } from "@/shared/ui/use-focus-after";
import { useSpoken } from "@/shared/ui/use-spoken";
import {
  matchesFilter,
  pickingFilters,
  pickingItems,
  pickingProgress,
  swappableCards,
  type PickingFilter,
  type PickingItem,
  type SalePick,
} from "../domain/picking";
import type { SaleDetail } from "../domain/sale";
import { changeStatusAction, swapPrintAction } from "../server/actions";
import { FinishDialog } from "./finish-dialog";
import { PickingCard } from "./picking-card";
import { LeftoversNotice, PendingNotice } from "./picking-notices";
import { PickingBar } from "./picking-progress";
import { PickingScene } from "./picking-scene";
import { ReloadPage } from "./sale-missing";
import { SparesDialog } from "./spares-dialog";
import { usePicks } from "./use-picks";

const groupNames: Record<CardCategory, string> = { pokemon: "Pokémon", trainer: "Treinadores", energy: "Energias" };
const notSaved = "Uma carta não foi salva. Confira o aviso nela e tente de novo.";

const detailOf = ({ inStock, toBuy }: PickingItem) =>
  [toBuy > 0 && `comprar ${toBuy}`, inStock > 0 && `separar ${inStock}`].filter(Boolean).join(", ");

type PickingViewProps = { sale: SaleDetail; picks: readonly SalePick[]; stock: StockData };

export function PickingView({ sale: loaded, ...props }: PickingViewProps) {
  const { latest, knows } = useWorkspace();
  const sale = latest(loaded);
  return knows(sale) ? <Picking sale={sale} {...props} /> : <ReloadPage />;
}

/** A montagem de um deck, com o celular na mão: o que já foi separado, o que há no estoque e o que falta comprar. */
function Picking({ sale, picks: loadedPicks, stock: stockData }: PickingViewProps) {
  const { cards, cardIndex, marks, sales, neededCopies, keepSale } = useWorkspace();
  const router = useRouter();
  const { index: stock } = useSavedStock(stockData);
  const { own, picks, errors, change, settle } = usePicks(sale.id, loadedPicks, stockData.loadedAt);
  /** `kept`: as cartas do filtro quando ele foi escolhido. Separar não tira a carta de baixo do dedo. */
  const [{ filter, kept }, setFilter] = useState<{ filter: PickingFilter; kept: ReadonlySet<string> }>({
    filter: "all",
    kept: new Set(),
  });
  const [dialog, setDialog] = useState<{ kind: "finish" } | { kind: "spares"; cardId: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [spoken, say] = useSpoken();
  const focusAfter = useFocusAfter();
  const listTop = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const failureBox = useRef<HTMLParagraphElement>(null);

  // O botão do fim da lista fica longe do aviso: sem isto, a falha passaria despercebida.
  useEffect(() => {
    if (failure) failureBox.current?.focus();
  }, [failure]);

  const items = useMemo(
    () => pickingItems({ id: sale.id, cards: sale.list.cards }, picks, sales, stock, cardIndex),
    [sale, picks, sales, stock, cardIndex],
  );
  const progress = pickingProgress(sale.list, own);
  // Só as que há no estoque: procurar no catálogo inteiro, por carta e a cada toque, sairia caro.
  const owned = useMemo(() => swappableCards(cards, stock, marks), [cards, stock, marks]);
  const sparesOf = ({ card, toBuy }: PickingItem) => (toBuy > 0 ? sparePrints(card, owned, stock, neededCopies) : []);
  const cover = cardIndex.get(sale.coverCardId ?? "");
  const editHref = `/vendas/${sale.id}/editar`;
  const opened = dialog?.kind === "spares" ? items.find(({ card }) => card.id === dialog.cardId) : undefined;

  if (sale.status !== "assembling" && !saving) {
    return (
      <div className={pageClass}>
        <EmptyState title="Esta venda não está em montagem">
          <Link href={`/vendas/${sale.id}`} className="btn-secondary">
            Ver a venda
          </Link>
        </EmptyState>
      </div>
    );
  }

  function choose(next: PickingFilter) {
    setFilter({
      filter: next,
      kept: new Set(items.filter((item) => matchesFilter(item, next)).map(({ card }) => card.id)),
    });
    // Já rolou a lista: a nova começa do começo, e não no meio.
    if ((listTop.current?.getBoundingClientRect().top ?? 0) < 0) listTop.current?.scrollIntoView();
  }

  function step({ card, needed }: PickingItem, delta: number) {
    // Concluindo: o servidor já compara com o número que estava na tela.
    if (saving) return;
    setFailure(null);
    say(`${card.name}: ${change(card.id, delta, needed)} de ${needed}`);
  }

  function removeLeftover({ cardId, quantity }: DeckCard) {
    if (saving) return;
    change(cardId, -quantity, own.get(cardId) ?? 0);
    say("Sobra tirada do deck");
    // O botão some com a sobra.
    focusBar();
  }

  const focusBar = () => bar.current?.focus({ preventScroll: true });

  async function finish() {
    if (saving) return;
    setSaving(true);
    setFailure(null);
    const result = (await settle())
      ? await send(changeStatusAction({ id: sale.id, version: sale.version }, "done", { missing: progress.missing }))
      : { ok: false as const, error: notSaved };
    if (result.ok) {
      // Continua "salvando" até a página da venda abrir.
      router.push(`/vendas/${sale.id}`);
      keepSale(result.value);
      return;
    }
    setSaving(false);
    setDialog(null);
    setFailure(result.error);
    router.refresh();
  }

  async function swap(from: string, to: string, quantity: number) {
    if (!(await settle())) return notSaved;
    const result = await send(swapPrintAction({ id: sale.id, version: sale.version }, { from, to, quantity }));
    if (!result.ok) {
      router.refresh();
      return result.error;
    }
    keepSale(result.value);
    setDialog(null);
    // O botão que abriu a janela pode ter sumido com a troca.
    focusAfter(focusBar);
    say("Versão trocada na lista");
    return null;
  }

  const askToFinish = () => (progress.complete ? void finish() : setDialog({ kind: "finish" }));
  const closeDialog = () => !saving && setDialog(null);
  const shown = items.filter((item) => kept.has(item.card.id) || matchesFilter(item, filter));

  return (
    <div style={toneStyle(toneOf(cover))} className={pageClass}>
      <BackLink href={`/vendas/${sale.id}`}>Voltar para a venda</BackLink>
      <PickingScene
        sale={sale}
        cover={cover}
        done={progress.total === 0 ? 0 : progress.picked / progress.total}
        complete={progress.complete}
      />

      <div ref={listTop} />
      <div
        ref={bar}
        tabIndex={-1}
        role="group"
        aria-label="Andamento da montagem"
        className="sticky top-0 z-10 -mx-3 border-b border-line bg-paper px-3 pt-4 pb-2 outline-none"
      >
        <PickingBar progress={progress} large />
        <div role="group" aria-label="Cartas mostradas" className="mt-2.5 -ml-1 flex flex-wrap gap-1">
          {(Object.entries(pickingFilters) as [PickingFilter, string][]).map(([key, name]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => choose(key)}
              className={tabClass}
            >
              {name} <span className="tabular-nums">{items.filter((item) => matchesFilter(item, key)).length}</span>
            </button>
          ))}
        </div>
      </div>
      <p role="status" className="sr-only">
        {spoken}
        {spoken && progress.complete && ". Deck completo"}
      </p>

      <div className="mt-5 grid gap-3 empty:hidden">
        {failure && (
          <p ref={failureBox} tabIndex={-1} role="alert" className="panel-danger scroll-mt-40 outline-none">
            {failure}
          </p>
        )}
        {progress.complete && (
          <div className="panel-success">
            <h2 className="text-lg font-semibold">Deck completo</h2>
            <p className="mt-1">
              {progress.total === 1 ? "A carta está separada." : `As ${progress.total} cartas estão separadas.`}
            </p>
            <button
              type="button"
              aria-disabled={saving}
              onClick={askToFinish}
              className="btn-primary mt-3 min-h-14 w-full text-lg sm:w-auto"
            >
              {saving ? "Salvando" : "Marcar como concluído"}
            </button>
          </div>
        )}
        <LeftoversNotice leftovers={progress.leftovers} errors={errors} onRemoved={removeLeftover} />
        <PendingNotice lines={sale.list.pendingLines} editHref={editHref} />
      </div>

      {items.length === 0 && sale.list.pendingLines.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="A lista está sem cartas">
            <Link href={editHref} className="btn-secondary">
              Importar lista
            </Link>
          </EmptyState>
        </div>
      ) : (
        shown.length === 0 &&
        items.length > 0 && (
          <p className="panel-success mt-5">
            {filter === "buy" ? "Não falta comprar nenhuma carta." : "Tudo que há no estoque já foi separado."}
          </p>
        )
      )}
      {categories.map((category) => {
        const all = items.filter(({ card }) => card.category === category);
        const visible = shown.filter(({ card }) => card.category === category);
        if (visible.length === 0) return null;
        return (
          <section key={category} className="mt-7">
            <h2 className="mb-4 text-xl font-semibold">
              {groupNames[category]}{" "}
              <span className="font-normal text-ink-soft tabular-nums">
                {all.reduce((sum, { picked }) => sum + picked, 0)} de {all.reduce((sum, { needed }) => sum + needed, 0)}
              </span>
            </h2>
            {/* A margem de rolagem livra o controle focado da barra presa no topo. */}
            <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 [&_*]:scroll-mt-40">
              {visible.map((item) => (
                <PickingCard
                  key={item.card.id}
                  item={item}
                  spares={sparesOf(item)}
                  error={errors.get(item.card.id)}
                  onStep={(delta) => step(item, delta)}
                  onSpares={() => setDialog({ kind: "spares", cardId: item.card.id })}
                />
              ))}
            </ul>
          </section>
        );
      })}
      {!progress.complete && progress.total > 0 && (
        <button type="button" onClick={askToFinish} className="btn-secondary mt-10 min-h-14 w-full text-lg sm:w-auto">
          Marcar como concluído
        </button>
      )}

      {dialog?.kind === "finish" && (
        <FinishDialog
          progress={progress}
          pendingLines={sale.list.pendingLines}
          detailOf={(cardId) => detailOf(items.find(({ card }) => card.id === cardId)!)}
          saving={saving}
          onConfirm={() => void finish()}
          onClose={closeDialog}
          stay={
            <button type="button" className="btn-primary min-h-12" aria-disabled={saving} onClick={closeDialog}>
              Continuar separando
            </button>
          }
        />
      )}
      {opened && (
        <SparesDialog
          item={opened}
          spares={sparesOf(opened)}
          onSwap={(to, quantity) => swap(opened.card.id, to, quantity)}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
