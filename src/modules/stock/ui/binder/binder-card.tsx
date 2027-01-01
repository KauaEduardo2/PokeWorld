import { useLayoutEffect, useRef } from "react";
import { HoloCard } from "@/modules/catalog/ui/holo-card";
import { copies as copiesText } from "@/shared/text";
import { Dialog } from "@/shared/ui/dialog";
import { prefersCalm } from "@/shared/ui/motion";
import type { OwnedCard } from "../../domain/binder";
import styles from "./binder.module.css";

const OUT_MS = 560;
const BACK_MS = 340;

/** Do bolso, um pouco para cima, como quem puxa a carta, e então até o centro. */
function pathFrom(pocket: HTMLElement, card: HTMLElement): Keyframe[] {
  const [start, end] = [pocket.getBoundingClientRect(), card.getBoundingClientRect()];
  const scale = start.width / end.width;
  const x = start.left + start.width / 2 - end.left - end.width / 2;
  const y = start.top + start.height / 2 - end.top - end.height / 2;
  return [
    { transform: `translate(${x}px, ${y}px) scale(${scale})` },
    { transform: `translate(${x * 0.93}px, ${y - start.height * 0.55}px) scale(${scale * 1.06})`, offset: 0.36 },
    { transform: "none" },
  ];
}

/** A carta fora do bolso, grande e com brilho. Só mostra: não diz o custo, para a tela poder ser vista por um cliente. */
export function BinderCard({
  owned: { card, copies },
  pocket,
  onClose,
}: {
  owned: OwnedCard;
  pocket: HTMLElement;
  onClose: () => void;
}) {
  const big = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLDivElement>(null);
  const closing = useRef(false);

  // Depois do efeito do `Dialog`: a janela já está aberta e a carta tem lugar.
  useLayoutEffect(() => {
    if (prefersCalm()) return;
    const running = [
      big.current!.animate(pathFrom(pocket, big.current!), { duration: OUT_MS, easing: "cubic-bezier(.3,.1,.2,1)" }),
      caption.current!.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: OUT_MS }),
    ];
    return () => running.forEach((animation) => animation.cancel());
  }, [pocket]);

  function close() {
    if (closing.current) return;
    // Com a janela redimensionada, o bolso pode não estar mais na tela.
    if (prefersCalm() || !pocket.isConnected) return onClose();
    closing.current = true;
    caption.current!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: BACK_MS / 2, fill: "forwards" });
    big.current!.animate(pathFrom(pocket, big.current!), {
      duration: BACK_MS,
      direction: "reverse",
      easing: "ease-in",
      fill: "forwards",
    }).onfinish = onClose;
  }

  return (
    <Dialog label={card.name} onClose={close} size="bare">
      <div className="py-4 text-center">
        <div ref={big} className={styles.big}>
          <HoloCard card={card} preview />
        </div>
        <div ref={caption} className={`${styles.caption} mt-4`}>
          <h2 className="text-2xl leading-tight font-semibold tracking-tight">{card.name}</h2>
          <p className={`${styles.quiet} tabular-nums`}>
            {card.set}, {card.setCode} {card.number}
            {card.setTotal ? `/${String(card.setTotal).padStart(3, "0")}` : ""}
          </p>
          <p className={`${styles.quiet} tabular-nums`}>{copiesText(copies)}</p>
          <button type="button" onClick={close} className="btn-secondary mt-3 text-ink">
            Guardar
          </button>
        </div>
      </div>
    </Dialog>
  );
}
