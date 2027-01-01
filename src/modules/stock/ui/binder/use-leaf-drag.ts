import { useEffect, useRef } from "react";
import { prefersCalm } from "@/shared/ui/motion";
import type { HeldLeaf } from "./use-page-turn";

/** Distância que separa um toque de um arrasto. */
const DRAG_PX = 10;
/** Parte do caminho, ou velocidade em pixels por milissegundo, que basta para virar ao soltar. */
const FAR_ENOUGH = 0.33;
const FAST_ENOUGH = 0.45;
/** Espera pelo clique que o navegador faz de um toque. */
const CLICK_WAIT_MS = 80;
/** Mais que isto é um toque longo, que não abre nada. */
const TAP_MS = 500;

type Options = {
  /** Quanto o dedo anda para a folha chegar ao outro lado. */
  reach: () => number;
  hold: (direction: 1 | -1) => HeldLeaf | null;
  follow: (leaf: HeldLeaf, progress: number) => void;
  letGo: (leaf: HeldLeaf, arrive: boolean) => void;
};
type Drag = {
  pointer: number;
  x: number;
  y: number;
  at: number;
  direction: 1 | -1;
  leaf: HeldLeaf | null;
  progress: number;
};

/** Folhear com o dedo ou o mouse. Devolve os eventos do elemento que recebe o gesto. */
export function useLeafDrag({ reach, hold, follow, letGo }: Options) {
  const drag = useRef<Drag | null>(null);
  /** O clique que o navegador dispara ao soltar não é um toque na carta. */
  const dragged = useRef(false);
  const tap = useRef(0);
  useEffect(() => () => window.clearTimeout(tap.current), []);

  /** Logo depois de um arrasto, o navegador engole o clique do toque seguinte: a carta pareceria não responder. */
  function completeTap(event: React.PointerEvent) {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (event.pointerType === "touch" && button) tap.current = window.setTimeout(() => button.click(), CLICK_WAIT_MS);
  }

  function finish(event: React.PointerEvent, allowed: boolean) {
    const ended = drag.current;
    if (!ended || ended.pointer !== event.pointerId) return;
    drag.current = null;
    const elapsed = event.timeStamp - ended.at;
    if (ended.leaf) {
      const speed = Math.abs(event.clientX - ended.x) / Math.max(1, elapsed);
      letGo(ended.leaf, allowed && (ended.progress > FAR_ENOUGH || (speed > FAST_ENOUGH && ended.progress > 0.04)));
    } else if (allowed && elapsed < TAP_MS && Math.hypot(event.clientX - ended.x, event.clientY - ended.y) < DRAG_PX) {
      completeTap(event);
    }
  }

  return {
    onPointerDown(event: React.PointerEvent) {
      dragged.current = false;
      if (event.button !== 0 || !event.isPrimary || prefersCalm()) return;
      drag.current = {
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        at: event.timeStamp,
        direction: 1,
        leaf: null,
        progress: 0,
      };
    },
    onPointerMove(event: React.PointerEvent<HTMLElement>) {
      const current = drag.current;
      if (!current || current.pointer !== event.pointerId) return;
      // O botão do mouse foi solto fora daqui, antes de a folha ficar presa a ele.
      if (event.buttons === 0) {
        finish(event, false);
        return;
      }
      const x = event.clientX - current.x;
      if (!current.leaf) {
        if (Math.abs(x) < DRAG_PX || Math.abs(x) < Math.abs(event.clientY - current.y)) return;
        dragged.current = true;
        current.direction = x < 0 ? 1 : -1;
        current.leaf = hold(current.direction);
        if (!current.leaf) {
          drag.current = null;
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      current.progress = Math.min(1, Math.max(0, (-x * current.direction) / reach()));
      follow(current.leaf, current.progress);
    },
    onPointerUp: (event: React.PointerEvent) => finish(event, true),
    onPointerCancel: (event: React.PointerEvent) => finish(event, false),
    onClickCapture(event: React.MouseEvent) {
      window.clearTimeout(tap.current);
      // `detail` zero é Enter, não o fim de um arrasto.
      if (!dragged.current || event.detail === 0) return;
      dragged.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
