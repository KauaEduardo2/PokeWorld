const SHUFFLE_MS = 520;
const STEP_MS = 95;
const TURN_MS = 380;
/** O monte já espalhado não atrasa a primeira carta, que sai enquanto ele se junta. */
const RIFFLE_MS = SHUFFLE_MS + 40;

type Cards = { pile: HTMLElement; cards: readonly HTMLElement[] };

/** O deck embaralha, as cartas voam viradas até o lugar e se revelam uma a uma. Devolve como parar tudo. */
export function animateHand({ pile, cards }: Cards, onEnd: () => void) {
  const from = pile.getBoundingClientRect();
  const layers = [...pile.children].map((layer, place) => {
    const side = place - 1;
    return layer.animate(
      [
        { translate: "0" },
        { translate: `${side * 46}px ${place % 2 ? -8 : 6}px`, rotate: `${side * 9}deg` },
        { translate: "0" },
        { translate: `${-side * 40}px` },
        { translate: "0" },
      ],
      { duration: RIFFLE_MS, easing: "ease-in-out" },
    );
  });
  const firstTurn = SHUFFLE_MS + cards.length * STEP_MS + 300;
  const moves = cards.map((card, place) => {
    const to = card.getBoundingClientRect();
    const start = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}) rotate(-8deg)`;
    return card.animate(
      [
        { transform: start, transformOrigin: "0 0" },
        { transform: "none", transformOrigin: "0 0" },
      ],
      {
        duration: TURN_MS,
        delay: SHUFFLE_MS + place * STEP_MS,
        fill: "backwards",
        easing: "cubic-bezier(0.2, 0.8, 0.25, 1)",
      },
    );
  });
  // `both`: a carta fica de frente até a tela trocar o estado, sem piscar o verso.
  const turns = cards.map((card, place) =>
    card
      .querySelector("[data-flip]")!
      .animate([{ transform: "rotateY(180deg)" }, { transform: "rotateY(90deg) scale(1.06)" }, { transform: "none" }], {
        duration: TURN_MS,
        delay: firstTurn + place * STEP_MS,
        fill: "both",
        easing: "ease-out",
      }),
  );
  turns.at(-1)!.onfinish = onEnd;
  return () => [...layers, ...moves, ...turns].forEach((animation) => animation.cancel());
}
