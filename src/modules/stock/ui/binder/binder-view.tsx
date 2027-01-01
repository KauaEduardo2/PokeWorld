"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { useWorkspace } from "@/modules/workspace/store";
import { prefersCalm } from "@/shared/ui/motion";
import { Scene } from "@/shared/ui/scene";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { useUrlFilters } from "@/shared/ui/use-url-filters";
import { buildBinder, nearestPage, turnFrom, visiblePages, type OwnedCard } from "../../domain/binder";
import { stockTotals } from "../../domain/stock";
import { useSavedStock, type StockData } from "@/modules/workspace/use-stock";
import { BinderBook } from "./binder-book";
import { BinderCard } from "./binder-card";
import { BinderHeader } from "./binder-header";
import styles from "./binder.module.css";
import { TurnBar } from "./turn-bar";
import { useCoverOpening } from "./use-cover-opening";
import { useLeafDrag } from "./use-leaf-drag";
import { usePageTurn } from "./use-page-turn";
import { useTwoPages } from "./use-two-pages";

const keys = ["ordem", "mostrar", "pagina"] as const;

/** O estoque como um fichário, para folhear e mostrar. Não grava nada e nunca diz o custo. */
export function BinderView({ data, releases }: { data: StockData; releases: Readonly<Record<string, string>> }) {
  const { cards, cardIndex } = useWorkspace();
  const { index } = useSavedStock(data);
  const { values, set, remove } = useUrlFilters(keys);
  const binder = useMemo(
    () => buildBinder(cards, index, { order: values.ordem, only: values.mostrar }),
    [cards, index, values.ordem, values.mostrar],
  );
  const { pages, sections, only } = binder;
  const last = pages.length;
  const empty = last === 0;
  /** Do estoque, mas fora do catálogo que esta tela carregou. */
  const unknown = [...index].filter(([cardId, { quantity }]) => quantity > 0 && !cardIndex.has(cardId)).length;

  const measured = useTwoPages();
  const two = measured ?? true;
  const stage = useRef<HTMLDivElement>(null);
  const {
    binder: book,
    page,
    turn,
    go,
    jump,
    step,
    hold,
    follow,
    letGo,
  } = usePageTurn({
    // Sem página no endereço, a pessoa acabou de chegar: começa pela capa.
    start: empty || values.pagina ? nearestPage(values.pagina, last) : 0,
    last,
    two,
    onArrive: (arrived) => set("pagina", String(arrived)),
  });
  const drag = useLeafDrag({
    reach: () => book.current!.querySelector<HTMLElement>("[data-side=right]")!.offsetWidth * (two ? 1.7 : 1),
    hold,
    follow,
    letGo,
  });
  useCoverOpening(book, {
    closed: page === 0 && turn === null && measured !== null,
    shown: values.mostrar,
    onOpen: () => go(1),
  });
  const [out, setOut] = useState<{ owned: OwnedCard; pocket: HTMLElement } | null>(null);

  const seen = visiblePages(page, two, last);
  const shown = seen.flatMap((number) => pages[number - 1] ?? []);
  const star = shown.flatMap((sheet) => sheet.cards).find(({ card }) => card.category === "pokemon")?.card;
  const near = [-3, -2, -1, 1, 2, 3].flatMap((away) => pages[page + away - 1]?.cards ?? []);

  /** Se o foco estava em uma carta, ela vai sair da tela: ele fica no fichário. */
  function keepFocus() {
    const active = document.activeElement;
    if (active !== stage.current && stage.current?.contains(active)) stage.current.focus({ preventScroll: true });
  }
  function move(direction: 1 | -1) {
    keepFocus();
    step(direction);
  }
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
    if (
      document.querySelector("dialog[open]") ||
      (event.target instanceof Element && event.target.closest("select, input"))
    )
      return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  function arrange(order: string) {
    set("ordem", order);
    remove("mostrar");
    jump(1);
  }
  /** O fichário passa a ser só da escolhida: fecha, mostra a marca dela na capa e abre. */
  function choose(section: string) {
    set("mostrar", section);
    jump(prefersCalm() ? 1 : 0);
  }
  function putBack(pocket: HTMLElement) {
    flushSync(() => setOut(null));
    if (!pocket.isConnected) stage.current?.focus({ preventScroll: true });
  }

  return (
    <section style={toneStyle(toneOf(star))}>
      <Scene ball={false} className="flex h-[max(35rem,calc(100dvh-var(--chrome)))] flex-col">
        <BinderHeader
          totals={stockTotals(index)}
          order={values.ordem}
          sections={sections}
          only={only}
          onArrange={arrange}
          onChoose={choose}
        />
        {unknown > 0 && (
          <p className="panel-warning mx-3.5 mt-2 py-2! md:mx-7">
            {unknown === 1 ? "1 carta ainda não aparece" : `${unknown} cartas ainda não aparecem`} aqui. Recarregue a
            página.
          </p>
        )}

        <div
          ref={stage}
          tabIndex={-1}
          role="group"
          aria-label="Fichário"
          data-two={two}
          className={`${styles.stage} relative min-h-0 flex-1 -outline-offset-4`}
          {...drag}
        >
          {measured !== null && (
            <BinderBook
              ref={book}
              binder={binder}
              releases={releases}
              page={page}
              turn={turn}
              two={two}
              outId={out?.owned.card.id}
              onOpen={(owned, pocket) => {
                if (!turn) setOut({ owned, pocket });
              }}
              onGo={(target) => {
                keepFocus();
                go(target);
              }}
            />
          )}
          {empty && (
            <div className="absolute top-1/2 left-1/2 z-10 grid w-[min(300px,84%)] -translate-1/2 justify-items-center gap-2 rounded-[20px] bg-white px-7 py-6 text-center shadow-2xl">
              <h2 className="text-xl leading-tight font-semibold">Seu fichário está vazio</h2>
              <p className="text-ink-soft">As cartas que você somar no Estoque aparecem aqui.</p>
              <Link href="/estoque?modo=adicionar" className="btn-primary mt-2">
                Adicionar cartas
              </Link>
            </div>
          )}
        </div>

        <TurnBar
          pages={seen}
          last={Math.max(last, 1)}
          sections={[...new Set(shown.map(({ section }) => section.name))]}
          canGoBack={turnFrom(page, -1, last, two) !== null}
          canGoOn={turnFrom(page, 1, last, two) !== null}
          onMove={move}
        />
      </Scene>

      {/* As imagens das páginas vizinhas já ficam prontas, para a folha não virar em branco. */}
      <div hidden>
        {near.map(({ card }) => (
          <CardImage key={card.id} card={card} eager />
        ))}
      </div>
      {out && <BinderCard owned={out.owned} pocket={out.pocket} onClose={() => putBack(out.pocket)} />}
    </section>
  );
}
