const DURATION = 2900;
/** Partes da duração em que as novas estão no centro e em que já encaixaram. */
const CENTER = 0.52;
const LEAVE = 0.66;
const LAND = 0.82;
/** Várias insígnias encaixam uma após a outra, sem alongar a cena. */
const STAGGER = 0.09;

/** As novas nascem no centro do estojo, giram, brilham e vão cada uma para o seu encaixe. Devolve como interromper. */
export function animateCelebration(felt: HTMLElement) {
  const running: Animation[] = [];
  const play = (element: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions) => {
    if (element) running.push(element.animate(frames, options));
  };

  const box = felt.getBoundingClientRect();
  const coins = [...felt.querySelectorAll<HTMLElement>("[data-coin]")];
  const size = Math.min(box.height * 0.86, (box.width / coins.length) * 1.02);
  const slots = coins.map((coin) => coin.getBoundingClientRect());
  coins.forEach((coin, index) => {
    const slot = slots[index]!;
    const scale = size / slot.width;
    const x = box.left + (box.width * (index + 0.5)) / coins.length - (slot.left + slot.width / 2);
    const y = box.top + box.height * 0.48 - (slot.top + slot.height / 2);
    const late = coins.length > 1 ? (STAGGER * index) / (coins.length - 1) : 0;
    const center = (grow: number, turn: number) => `translate3d(${x}px, ${y}px, 0) scale(${grow}) rotateY(${turn}deg)`;
    const inSlot = (grow: number) => `translate3d(0, 0, 0) scale(${grow}) rotateY(720deg)`;

    play(
      coin,
      [
        { transform: center(scale * 0.2, 0), opacity: 0, easing: "cubic-bezier(.2,.8,.3,1)" },
        { transform: center(scale, 560), opacity: 1, offset: 0.36, easing: "cubic-bezier(.2,.7,.3,1)" },
        { transform: center(scale, 720), opacity: 1, offset: CENTER },
        { transform: center(scale, 720), opacity: 1, offset: LEAVE + late, easing: "cubic-bezier(.6,0,.85,.4)" },
        { transform: inSlot(1), opacity: 1, offset: LAND + late, easing: "ease-out" },
        { transform: inSlot(1.14), opacity: 1, offset: LAND + late + 0.05 },
        { transform: inSlot(1), opacity: 1 },
      ],
      { duration: DURATION, fill: "both" },
    );
    play(coin.querySelector("[data-glint]"), [{ transform: "translateX(-10px)" }, { transform: "translateX(165px)" }], {
      duration: 620,
      delay: 1420,
      easing: "ease-in-out",
      fill: "both",
    });
    play(
      coin.parentElement,
      [
        { opacity: 0, transform: "scale(.7)" },
        { opacity: 1, transform: "scale(1)", offset: 0.3 },
        { opacity: 0, transform: "scale(1.5)" },
      ],
      {
        duration: 650,
        delay: DURATION * (LAND + late),
        pseudoElement: "::before",
      },
    );
  });
  for (const old of felt.querySelectorAll("[data-owned]")) {
    play(
      old,
      [
        { opacity: 1 },
        { opacity: 0.22, offset: 0.15 },
        { opacity: 0.22, offset: LEAVE },
        { opacity: 1, offset: LAND },
        { opacity: 1 },
      ],
      { duration: DURATION },
    );
  }
  play(
    felt.querySelector("[data-halo]"),
    [
      { opacity: 0 },
      { opacity: 0.9, offset: 0.3 },
      { opacity: 0.75, offset: LEAVE },
      { opacity: 0, offset: 0.8 },
      { opacity: 0 },
    ],
    { duration: DURATION },
  );
  return () => running.forEach((animation) => animation.cancel());
}
