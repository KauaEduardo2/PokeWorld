import { prefersCalm } from "@/shared/ui/motion";

/** Uma cópia da carta voa até a Poké Bola da cena, que balança como em uma captura. */
export function flyToBall(from: Element | null | undefined, ball: Element | null | undefined) {
  if (!(from instanceof HTMLImageElement) || !ball || prefersCalm()) return;
  const [start, end] = [from.getBoundingClientRect(), ball.getBoundingClientRect()];
  const ghost = from.cloneNode() as HTMLImageElement;
  Object.assign(ghost.style, {
    position: "fixed",
    zIndex: "40",
    pointerEvents: "none",
    left: `${start.left}px`,
    top: `${start.top}px`,
    width: `${start.width}px`,
  });
  document.body.append(ghost);
  const x = end.left + end.width / 2 - start.left - start.width / 2;
  const y = end.top + end.height / 2 - start.top - start.height / 2;
  const flight = ghost.animate(
    [
      { transform: "none", opacity: 1 },
      { transform: `translate(${x * 0.55}px, ${y * 0.55 - 40}px) scale(0.7) rotate(6deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x}px, ${y}px) scale(0.18) rotate(14deg)`, opacity: 0.2 },
    ],
    { duration: 420, easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
  );
  flight.onfinish = () => {
    ghost.remove();
    ball.animate(
      ["0deg", "-16deg", "14deg", "-9deg", "5deg", "0deg"].map((rotate) => ({ rotate })),
      { duration: 700, easing: "ease-in-out" },
    );
  };
  flight.oncancel = () => ghost.remove();
}
