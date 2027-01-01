"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import type { Card, CardCategory } from "@/modules/catalog/domain/card";
import { findCover } from "@/modules/decks/domain/cover";
import { DECK_SIZE } from "@/modules/decks/domain/deck";
import { addBlock } from "@/modules/decks/domain/deck-rules";
import { exportDeckList } from "@/modules/decks/domain/export-list";
import type { ImportedLine } from "@/modules/decks/domain/import-list";
import { teamOf } from "@/modules/decks/domain/team";
import { useWorkspace } from "@/modules/workspace/store";
import { formatCents } from "@/shared/money";
import { CopyDialog } from "@/shared/ui/copy-dialog";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import {
  arrangeLines,
  changeQuantity,
  draftFrom,
  emptyDraft,
  inCategory,
  libraryOf,
  noFilters,
  searchFor,
  type Draft,
  type LibraryFilters,
} from "../domain/builder";
import styles from "./deck-builder.module.css";
import { DeckPanel, type PendingLine } from "./deck-panel";
import { DeckScene } from "./deck-scene";
import { ImportDialog, OptionsDialog, ResetDialog, ZoomDialog } from "./dialogs";
import { keepDraft, readDraft } from "./draft-storage";
import { flyToBall } from "./effects";
import { HandDialog } from "./hand-dialog";
import { Library } from "./library";
import type { LibraryGridHandle } from "./library-grid";
import { MenuTeam } from "./menu-team";
import { blockTexts } from "./quantity-step";
import { SheetHeader } from "./sheet-header";
import { TestHandButton } from "./test-hand-button";
import { useMessage } from "./use-message";
import { useSheet } from "./use-sheet";

const PARTY_MS = 2600;

/** A página ocupa a tela e não rola: quem rola são o catálogo e o deck. Em janela muito baixa ou com muito zoom, volta a rolar. No celular, vai até a borda de baixo. */
const screenClass =
  "relative h-(--page) [--page:max(30rem,calc(100dvh-var(--chrome)+0.75rem))] md:[--page:max(30rem,calc(100dvh-var(--chrome)))]";

const never = () => () => {};
/** O rascunho mora no navegador, então a montagem só começa nele. */
const useInBrowser = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

export function DeckBuilderView({ businessId }: { businessId: string }) {
  if (useInBrowser()) return <Builder key={businessId} businessId={businessId} />;
  return (
    <section className={screenClass}>
      <h1 className="px-2 py-4 text-3xl font-semibold tracking-tight">Deck Builder</h1>
    </section>
  );
}

type OpenDialog =
  { kind: "zoom"; cardId: string } | { kind: "copy"; text: string } | { kind: "import" | "reset" | "options" | "hand" };

/** Monta um deck de 60 cartas do zero ou a partir de uma lista. Nada é gravado: o resultado é a lista copiada. */
function Builder({ businessId }: { businessId: string }) {
  const { cards: catalog, cardIndex, coverIndex, summaryOf } = useWorkspace();
  const [draft, setDraft] = useState<Draft>(() => readDraft(businessId));
  const [filters, setFilters] = useState<LibraryFilters>(noFilters);
  const [tab, setTab] = useState<CardCategory>("pokemon");
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const { message, say } = useMessage();
  const [party, setParty] = useState<{ id: number; types: string[] } | null>(null);
  const sheet = useSheet();
  const root = useRef<HTMLElement>(null);
  const grid = useRef<LibraryGridHandle>(null);
  const libraryScroller = useRef<HTMLDivElement>(null);
  const partyTimer = useRef<number>(undefined);

  useEffect(() => keepDraft(businessId, draft), [businessId, draft]);

  // A janela devolve o foco a quem a abriu, que pode ter saído da página: a carta removida, o botão do deck vazio.
  const isDialogOpen = dialog !== null;
  const wasDialogOpen = useRef(false);
  useEffect(() => {
    if (wasDialogOpen.current && !isDialogOpen && document.activeElement === document.body)
      document.getElementById("deck")?.focus();
    wasDialogOpen.current = isDialogOpen;
  }, [isDialogOpen]);

  const library = useMemo(() => libraryOf(catalog), [catalog]);
  const sets = useMemo(
    () => [
      ["", "Todas as expansões"] as const,
      ...[...new Set(library.map((card) => card.set))].map((name) => [name, name] as const),
    ],
    [library],
  );

  // O catálogo pode ser recarregado com a página aberta e já não ter uma carta do deck.
  const known = draft.cards.filter(({ cardId }) => cardIndex.has(cardId));
  const missing = draft.cards.filter(({ cardId }) => !cardIndex.has(cardId));
  const pending: PendingLine[] = [
    ...draft.pendingLines.map((text, position) => ({
      text,
      seekable: true,
      drop: () => setDraft({ ...draft, pendingLines: draft.pendingLines.toSpliced(position, 1) }),
    })),
    ...missing.map(({ cardId, quantity }) => ({
      text: `${quantity} de uma carta que saiu do catálogo (${cardId})`,
      seekable: false,
      drop: () => setDraft({ ...draft, cards: draft.cards.filter((card) => card.cardId !== cardId) }),
    })),
  ];
  const pendingLines = pending.map(({ text }) => text);
  const summary = summaryOf({ cards: known, pendingLines });
  const lines = known.map(({ cardId, quantity }) => ({ card: cardIndex.get(cardId)!, quantity }));
  const quantities = new Map(known.map(({ cardId, quantity }) => [cardId, quantity]));
  const quantityOf = (card: Card) => quantities.get(card.id) ?? 0;
  const blockOf = (card: Card) => addBlock(summary, card, quantityOf(card));
  const cover = findCover("", known, coverIndex);
  const team = teamOf(lines.toSorted((a, b) => b.quantity - a.quantity));

  /** No celular, o catálogo aberto por inteiro cobre o deck. */
  function uncoverDeck() {
    if (sheet.snap === "full") sheet.setSnap("half");
  }

  function change(card: Card, by: 1 | -1, image?: Element | null) {
    const block = by > 0 ? blockOf(card) : null;
    if (block) return say(`${card.name}: ${blockTexts[block].replace(/^./, (letter) => letter.toLowerCase())}.`);
    const cards = changeQuantity(draft.cards, card.id, by);
    setDraft({ ...draft, cards });
    if (by > 0) setTab(card.category);
    if (image) flyToBall(image, root.current?.querySelector("[data-ball]"));

    const next = summaryOf({ cards: cards.filter(({ cardId }) => cardIndex.has(cardId)), pendingLines });
    if (next.size === DECK_SIZE) {
      say(`Deck completo: ${DECK_SIZE} cartas!`);
      uncoverDeck();
      window.clearTimeout(partyTimer.current);
      const types = [
        ...new Set([...lines.map((line) => line.card), card].flatMap(({ energyType }) => energyType ?? [])),
      ];
      setParty((current) => ({ id: (current?.id ?? 0) + 1, types }));
      partyTimer.current = window.setTimeout(() => setParty(null), PARTY_MS);
    } else say(`${card.name}: ${quantityOf(card) + by} no deck. Total: ${next.size}.`, false);
  }

  function filter(changes: Partial<LibraryFilters>) {
    setFilters({ ...filters, ...changes });
    if (changes.category) setTab(changes.category);
    libraryScroller.current?.scrollTo({ top: 0 });
  }

  /** Leva o nome da linha pendente para a busca do catálogo. */
  function seek(pendingLine: string) {
    setFilters({ ...noFilters, search: searchFor(pendingLine) });
    libraryScroller.current?.scrollTo({ top: 0 });
    flushSync(() => sheet.setSnap("full"));
    libraryScroller.current?.focus({ preventScroll: true }); // no celular, o deck acabou de ser coberto
  }

  /** A aba do deck leva o catálogo à mesma categoria. */
  function showTab(category: CardCategory) {
    setTab(category);
    if (filters.category === category || (filters.category === "" && grid.current?.scrollTo(category))) return;
    filter({ ...inCategory(category), search: "" }); // a busca era por outra coisa
  }

  function openList(list: readonly ImportedLine[]) {
    const { cards, pendingLines, swapped } = draftFrom(list, cardIndex);
    setDraft({ cards, pendingLines });
    setTab("pokemon");
    setDialog(null);
    uncoverDeck();
    const size = cards.reduce((sum, { quantity }) => sum + quantity, 0);
    say(
      `${size === 1 ? "1 carta importada" : `${size} cartas importadas`}${swapped > 0 ? `, ${swapped} ${swapped === 1 ? "trocada" : "trocadas"} pela versão simples` : ""}.`,
    );
  }

  async function copy() {
    if (summary.size === 0) return say("O deck ainda não tem cartas.");
    const text = exportDeckList(arrangeLines(lines));
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return setDialog({ kind: "copy", text }); // sem permissão ou fora de HTTPS: a pessoa copia da janela
    }
    setDialog(null);
    say(
      `Lista copiada: ${summary.size} cartas${pendingLines.length > 0 ? `. ${pendingLines.length === 1 ? "A linha pendente ficou" : "As linhas pendentes ficaram"} de fora` : ""}.`,
    );
  }

  function startOver() {
    if (draft.cards.length + draft.pendingLines.length > 0) return setDialog({ kind: "reset" });
    setDialog(null);
    say("O deck já está vazio.");
  }

  const actions = (
    <>
      <button type="button" onClick={() => setDialog({ kind: "import" })} className="btn-secondary">
        Importar lista
      </button>
      <button type="button" onClick={startOver} className="btn-secondary">
        Novo deck
      </button>
    </>
  );
  const copyButton = (
    <button
      type="button"
      onClick={copy}
      aria-disabled={summary.size === 0}
      className="btn-primary aria-disabled:bg-ink-soft"
    >
      Copiar lista
    </button>
  );
  const testHand = { size: summary.size, pending: pending.length, onOpen: () => setDialog({ kind: "hand" }) };
  const zoomed = dialog?.kind === "zoom" ? cardIndex.get(dialog.cardId) : undefined;
  const closeDialog = () => setDialog(null);

  return (
    <section
      ref={root}
      aria-label="Deck Builder"
      style={{ ...toneStyle(toneOf(cover)), "--sheet": sheet.height } as React.CSSProperties}
      className={`${screenClass} max-lg:-mx-3 max-lg:-mb-3 max-lg:overflow-hidden md:max-lg:mx-0 lg:grid lg:grid-cols-[minmax(0,1fr)_clamp(330px,31vw,480px)] lg:gap-4`}
    >
      <h1 className="sr-only lg:hidden">Deck Builder</h1>
      <div
        data-snap={sheet.snap}
        className="group isolate flex min-h-0 min-w-0 flex-col overflow-hidden bg-paper max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:h-(--sheet) max-lg:rounded-t-3xl max-lg:shadow-[0_-1px_0_var(--color-line),0_-14px_36px_-10px_#16181d4d] lg:relative max-lg:transition-[height] max-lg:duration-300 max-lg:ease-out"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          className={`max-lg:hidden ${styles.watermark}`}
        >
          <circle cx="50" cy="50" r="46" />
          <path d="M4 50h32M64 50h32" />
          <circle cx="50" cy="50" r="14" />
        </svg>
        <div className="hidden items-center gap-2 px-2 pt-3 pb-3 lg:flex">
          <h1 className="mr-auto text-3xl font-semibold tracking-tight">Deck Builder</h1>
          {actions}
        </div>
        <SheetHeader sheet={sheet} copyButton={copyButton} onOptions={() => setDialog({ kind: "options" })} />
        <div className="flex min-h-0 flex-1 flex-col max-lg:group-data-[snap=closed]:invisible">
          <Library
            library={library}
            sets={sets}
            filters={filters}
            onFilter={filter}
            onSearchFocus={() => sheet.setSnap("full")}
            quantityOf={quantityOf}
            blockOf={blockOf}
            onChange={change}
            onZoom={(card) => setDialog({ kind: "zoom", cardId: card.id })}
            gridRef={grid}
            scroller={libraryScroller}
          />
        </div>
      </div>

      <div
        // Coberto pelo painel aberto por inteiro, o deck sai do caminho do teclado.
        className={`flex h-full min-h-0 flex-col overflow-hidden bg-white lg:rounded-[28px] lg:shadow-[0_0_0_1px_var(--color-line),0_18px_44px_-26px_#16181d59] ${sheet.snap === "full" ? "max-lg:invisible" : ""}`}
      >
        <DeckScene size={summary.size} cover={cover} party={summary.size === DECK_SIZE ? party : null}>
          <TestHandButton {...testHand} className="absolute bottom-1.5 left-3 lg:hidden" />
        </DeckScene>
        <DeckPanel
          lines={lines}
          pending={pending}
          onSeek={seek}
          tab={tab}
          onTab={showTab}
          blockOf={blockOf}
          onChange={change}
          onZoom={(card) => setDialog({ kind: "zoom", cardId: card.id })}
          onImport={() => setDialog({ kind: "import" })}
        />
        <div className="hidden shrink-0 flex-wrap items-center gap-2 border-t border-line px-4 py-3 lg:flex [&>.btn-primary]:px-4 max-[1399px]:[&>button]:flex-1">
          <dl className="mr-auto leading-tight max-[1399px]:w-full">
            <dt className="text-sm text-ink-soft">Custo das cartas</dt>
            <dd className="font-semibold tabular-nums">
              {summary.costCents !== null
                ? formatCents(summary.costCents)
                : pendingLines.length > 0
                  ? "Incompleto"
                  : "Sem cartas"}
            </dd>
          </dl>
          <TestHandButton {...testHand} />
          {copyButton}
        </div>
      </div>

      <p
        role="status"
        className={
          message.loud
            ? "fixed bottom-7 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-center font-semibold text-white shadow-lg max-lg:top-4 max-lg:bottom-auto max-lg:w-max max-lg:max-w-[calc(100vw-24px)]"
            : "sr-only"
        }
      >
        {message.text}
      </p>
      <MenuTeam team={team} cover={cover} />

      {zoomed && (
        <ZoomDialog
          card={zoomed}
          message={message}
          quantity={quantityOf(zoomed)}
          block={blockOf(zoomed)}
          onChange={change}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "hand" && <HandDialog lines={lines} onClose={closeDialog} />}
      {dialog?.kind === "import" && (
        <ImportDialog
          replaces={draft.cards.length + draft.pendingLines.length > 0}
          onOpen={openList}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === "copy" && <CopyDialog label="Lista do deck" text={dialog.text} onClose={closeDialog} />}
      {dialog?.kind === "options" && (
        <OptionsDialog filters={filters} sets={sets} onFilter={filter} onClose={closeDialog}>
          {actions}
          {copyButton}
        </OptionsDialog>
      )}
      {dialog?.kind === "reset" && (
        <ResetDialog
          size={summary.size}
          onReset={() => {
            setDraft(emptyDraft);
            setTab("pokemon");
            closeDialog();
          }}
          onClose={closeDialog}
        />
      )}
    </section>
  );
}
