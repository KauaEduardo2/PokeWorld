import { useRef, useState } from "react";

export type Snap = "closed" | "half" | "full";

/** Alturas do painel do catálogo no celular, em pixels ou em fração da página. */
const CLOSED = 68;
const HALF = 0.56;
/** O que sobra do deck, no alto, com o painel aberto por inteiro. */
const FULL_GAP = 8;
const DRAG_START = 6;

/** As mesmas alturas em CSS. `--page` é a altura da página. */
const heights: Record<Snap, string> = {
  closed: `${CLOSED}px`,
  half: `calc(var(--page) * ${HALF})`,
  full: `calc(var(--page) - ${FULL_GAP}px)`,
};

type Grab = { y: number; startHeight: number; height: number; page: number; sheet: HTMLElement; moved: boolean };

/** Painel que sobe sobre o deck: arrastar escolhe a altura mais próxima, e botões fazem o mesmo. */
export function useSheet() {
  const [snap, setSnap] = useState<Snap>("half");
  const grab = useRef<Grab | null>(null);

  function end() {
    const { current } = grab;
    grab.current = null;
    if (!current?.moved) return;
    const { sheet, page, height } = current;
    Object.assign(sheet.style, { height: "", transition: "" });
    const options: [Snap, number][] = [
      ["closed", CLOSED],
      ["half", page * HALF],
      ["full", page - FULL_GAP],
    ];
    setSnap(
      options.reduce((best, option) => (Math.abs(option[1] - height) < Math.abs(best[1] - height) ? option : best))[0],
    );
  }

  return {
    snap,
    setSnap,
    height: heights[snap],
    /** Para o cabeçalho do painel, que precisa ser filho direto dele. */
    grip: {
      onPointerDown(event: React.PointerEvent<HTMLElement>) {
        const sheet = event.currentTarget.parentElement!;
        grab.current = {
          y: event.clientY,
          startHeight: sheet.offsetHeight,
          height: sheet.offsetHeight,
          page: sheet.parentElement!.offsetHeight,
          sheet,
          moved: false,
        };
      },
      onPointerMove(event: React.PointerEvent<HTMLElement>) {
        const { current } = grab;
        if (!current) return;
        if (event.buttons === 0) return end(); // o botão foi solto fora do cabeçalho
        const distance = current.y - event.clientY;
        if (!current.moved) {
          if (Math.abs(distance) < DRAG_START) return;
          // Só agora: capturar no toque tiraria o clique dos botões do cabeçalho.
          current.moved = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        current.height = Math.min(current.page - FULL_GAP, Math.max(CLOSED, current.startHeight + distance));
        // Direto no elemento: passar pelo estado refaria a página inteira a cada movimento.
        Object.assign(current.sheet.style, { height: `${current.height}px`, transition: "none" });
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}
