import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Card } from "@/modules/catalog/domain/card";
import { HoloCard } from "@/modules/catalog/ui/holo-card";
import { dealFrom, openingOf, type Deal } from "@/modules/decks/domain/opening-hand";
import { countCards } from "@/shared/text";
import { Dialog, DialogClose } from "@/shared/ui/dialog";
import { prefersCalm } from "@/shared/ui/motion";
import { Scene } from "@/shared/ui/scene";
import { GOLD, toneStyle, type Tone } from "@/shared/ui/tone";
import { useSpoken } from "@/shared/ui/use-spoken";
import type { DraftLine } from "../domain/builder";
import { describeHand, namesOf } from "../domain/hand-texts";
import { animateHand } from "./animate-hand";
import { CardBack } from "./card-back";
import { HandCard } from "./hand-card";
import { HandChance } from "./hand-chance";
import styles from "./hand-dialog.module.css";
import { HandPrizes } from "./hand-prizes";

/** A cena muda de tom quando a mão não começa o jogo; o título diz o motivo. */
const warningTone: Tone = {
  sky: "var(--color-warning-soft)",
  hill: "#fbe2b4",
  ground: "#f3cd86",
  ink: "var(--color-warning-ink)",
};

/** `dealt`: as cartas já chegaram e estão de frente. */
type Round = { id: number; deal: Deal; drawn: number; dealt: boolean };

/** Embaralha o deck e mostra a mão inicial. Nada é gravado, e o deck não muda. */
export function HandDialog({ lines: current, onClose }: { lines: readonly DraftLine[]; onClose: () => void }) {
  // O deck de quando a janela abriu: se o catálogo recarregar com ela aberta e perder uma carta, já não seriam 60.
  const [lines] = useState(current);
  const newRound = (id: number): Round => ({ id, deal: dealFrom(lines, Math.random), drawn: 0, dealt: prefersCalm() });
  const [round, setRound] = useState(() => newRound(0));
  const [zoomed, setZoomed] = useState<Card | null>(null);
  const start = useRef<HTMLButtonElement>(null);
  const pileRef = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLDivElement>(null);

  const { id, deal, drawn, dealt } = round;
  const { hand, prizes, pile } = deal;
  const opening = openingOf(lines);
  const result = describeHand(hand, opening);
  const isWarning = dealt && !result.ready;
  const drawnCards = pile.slice(0, drawn);
  const lastDrawn = drawnCards.at(-1);
  const left = pile.length - drawn;

  useEffect(() => start.current?.focus({ preventScroll: true }), []);

  // Cada mão tem a sua animação: a próxima, comprar ou fechar encerram a anterior.
  useEffect(() => {
    if (dealt) return;
    const cards = [...table.current!.querySelectorAll<HTMLElement>("[data-hand]")];
    return animateHand({ pile: pileRef.current!, cards }, () =>
      setRound((latest) => (latest.id === id ? { ...latest, dealt: true } : latest)),
    );
  }, [id, dealt]);

  useEffect(() => {
    if (drawn > 0)
      table
        .current!.querySelector("[data-drawn]:last-child")!
        .scrollIntoView({ block: "nearest", behavior: prefersCalm() ? "auto" : "smooth" });
  }, [drawn]);

  function again() {
    setRound(newRound(id + 1));
    table.current!.closest("dialog")!.scrollTo({ top: 0 });
  }

  return (
    <>
      <Dialog label="Testar mão" onClose={onClose} size="stage">
        <div className="flex min-h-dvh flex-col md:min-h-0">
          <DialogClose onClose={onClose} />
          <div className="relative">
            <div style={isWarning ? toneStyle(warningTone) : undefined}>
              <Scene ball={false} className="h-33 rounded-none! md:h-43">
                <div className="absolute top-4 left-4 max-w-[58%] text-tone md:top-6 md:left-7">
                  <h2 className="text-[23px] leading-tight font-semibold tracking-tight md:text-[34px]">
                    {dealt ? result.title : "Embaralhando"}
                  </h2>
                  {dealt && (
                    <p className="mt-1 text-sm leading-tight font-medium md:mt-1.5 md:text-base">{result.text}</p>
                  )}
                </div>
              </Scene>
            </div>
            <div className="absolute top-3.5 right-16 w-13 md:top-5.5 md:right-23 md:w-22">
              <div ref={pileRef} aria-hidden="true" className="relative">
                {[6, 3, 0].map((shift, place) => (
                  <CardBack
                    key={shift}
                    style={{ transform: `translate(${shift}px, ${shift}px)` }}
                    className={`drop-shadow-sm ${place > 0 ? "absolute inset-0" : ""} ${left <= place ? "invisible" : ""}`}
                  />
                ))}
              </div>
              <p
                className={`absolute top-full right-0 mt-1 w-max text-[13px] font-semibold md:top-11 md:right-full md:mt-0 md:mr-3 md:w-18 md:text-right md:text-[15px] md:leading-tight ${isWarning ? "text-warning-ink" : "text-tone"}`}
              >
                {left} <span className="max-md:sr-only">{left === 1 ? "carta" : "cartas"}</span> no deck
              </p>
            </div>
          </div>
          {/* Separados: comprar no meio da animação não pode calar a leitura da mão. */}
          <Announcement
            key={`hand-${id}`}
            text={dealt ? `Mão: ${namesOf(hand)}. ${result.title}. ${result.text}` : ""}
          />
          <Announcement
            key={`drawn-${id}`}
            text={lastDrawn ? `${lastDrawn.name} comprada. ${countCards(left)} no deck.` : ""}
          />

          <div
            ref={table}
            style={{ "--gold": GOLD } as React.CSSProperties}
            className={`relative -mt-4 grid grid-cols-3 gap-x-2.5 gap-y-3 px-4 pb-5 sm:grid-cols-4 md:-mt-5.5 lg:grid-cols-7 lg:gap-x-3.5 lg:gap-y-5 lg:px-7 lg:pb-6 ${dealt ? "" : styles.dealing}`}
          >
            <ul aria-label="Mão" className="contents">
              {hand.map((card, place) => (
                <HandCard
                  key={`${id}-${place}`}
                  data-hand
                  card={card}
                  onZoom={setZoomed}
                  faceDown={!dealt}
                  style={{ zIndex: hand.length - place }}
                />
              ))}
            </ul>
            <HandChance opening={opening} />
            {drawn > 0 && (
              <ul aria-label="Cartas compradas" className="contents">
                {drawnCards.map((card, place) => (
                  <HandCard
                    key={`${id}-${place}`}
                    data-drawn
                    card={card}
                    onZoom={setZoomed}
                    note={`${place + 1}ª compra`}
                    className={`order-1 scroll-my-5 ${styles.drawn}`}
                  />
                ))}
              </ul>
            )}
            {/* A chave vira os prêmios de novo a cada mão. */}
            <HandPrizes
              key={id}
              cards={prizes}
              onZoom={setZoomed}
              className="order-2 col-span-full lg:col-span-3 lg:col-start-5"
            />
          </div>

          <div className="sticky bottom-0 z-10 mt-auto flex gap-2.5 border-t border-line bg-paper px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] max-md:[&>button]:flex-1 max-md:[&>button]:px-2 lg:px-7">
            <button ref={start} type="button" onClick={again} className="btn-primary">
              Nova mão
            </button>
            <button
              type="button"
              aria-disabled={left === 0}
              onClick={() => left > 0 && setRound({ ...round, drawn: drawn + 1, dealt: true })}
              className="btn-secondary aria-disabled:cursor-not-allowed aria-disabled:bg-neutral-soft aria-disabled:text-neutral-ink"
            >
              {left > 0 ? "Comprar carta" : "Acabaram as cartas"}
            </button>
          </div>
        </div>
      </Dialog>
      {zoomed && (
        <Dialog label={zoomed.name} onClose={() => setZoomed(null)} size="narrow">
          <div className="p-5 text-center">
            <div className="mx-auto w-[min(100%,50dvh)] [perspective:900px]">
              <HoloCard card={zoomed} />
            </div>
            <h2 className="mt-4 text-xl font-semibold tracking-tight">{zoomed.name}</h2>
            <button type="button" onClick={() => setZoomed(null)} className="btn-secondary mt-3">
              Voltar para a mão
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

/** Texto só para leitor de tela. A região nasce vazia: o que já vem preenchido não é lido. */
function Announcement({ text }: { text: string }) {
  const [spoken, say] = useSpoken();
  const announce = useEffectEvent(say);
  useEffect(() => announce(text), [text]);
  return (
    <p role="status" className="sr-only">
      {spoken}
    </p>
  );
}
