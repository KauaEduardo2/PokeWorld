type Turn = {
  /** Da capa para dentro, ou de volta. */
  cover: boolean;
  two: boolean;
  forward: boolean;
};

const COVER_MS = 900;
const TWO_MS = 620;
const ONE_MS = 420;

export type TurnMotion = {
  /** De 0, parada onde estava, a 1, no destino: a folha segue o dedo. */
  follow: (progress: number) => void;
  /** Solta: segue até o destino ou volta para onde estava. */
  release: (arrive: boolean) => void;
  cancel: () => void;
};

/** Vira a folha que está em `[data-leaf]`. Voltar é a mesma animação de trás para a frente. Começa parada. */
export function animateTurn(binder: HTMLElement, { cover, two, forward }: Turn, onEnd: () => void): TurnMotion {
  const duration = cover ? COVER_MS : two ? TWO_MS : ONE_MS;
  const easing = cover ? "cubic-bezier(.5,.05,.2,1)" : "cubic-bezier(.45,.05,.25,1)";
  // Com uma página só, a folha some ao passar de lado: não há onde pousar.
  const end = two ? -180 : -112;
  const running: Animation[] = [];
  const add = (element: Element | null, frames: Keyframe[]) => {
    if (!element) return;
    const animation = element.animate(frames, { duration, easing, fill: "both" });
    animation.pause();
    running.push(animation);
  };
  const part = (name: string) => binder.querySelector(`[data-${name}]`);

  const leaf = binder.querySelector("[data-leaf]")!;
  add(leaf, [
    { transform: "rotateY(0deg)" },
    { transform: `rotateY(${end / 2}deg) rotateX(1.2deg)`, offset: 0.5 },
    { transform: `rotateY(${end}deg)` },
  ]);
  add(part("front-shade"), [{ opacity: 0 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0.75 }]);
  add(part("back-shade"), [{ opacity: 0.75 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0 }]);
  add(part("sheen"), [{ opacity: 0 }, { opacity: 1, offset: 0.28 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }]);
  add(part("right-shade"), [{ opacity: 0.7 }, { opacity: 0 }]);
  if (two && !cover) add(part("left-shade"), [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 0.55 }]);
  if (two && cover) add(binder, [{ transform: "translateX(calc(var(--page-width) / -2))" }, { transform: "none" }]);

  const seek = (time: number) => running.forEach((animation) => (animation.currentTime = time * duration));
  /** Nunca nas pontas: solta exatamente ali, a animação recomeçaria do outro lado. */
  const follow = (progress: number) => {
    const inside = Math.min(0.999, Math.max(0.001, progress));
    seek(forward ? inside : 1 - inside);
  };
  follow(0);
  running[0]!.onfinish = onEnd;

  return {
    follow,
    release: (arrive) =>
      running.forEach((animation) => {
        animation.playbackRate = arrive === forward ? 1 : -1;
        animation.play();
      }),
    cancel: () => running.forEach((animation) => animation.cancel()),
  };
}
