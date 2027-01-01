import Image from "next/image";
import { cardImageUrl } from "@/integrations/card-images";
import { prefersCalm } from "@/shared/ui/motion";
import type { Card } from "../domain/card";
import { CardImage } from "./card-image";
import styles from "./holo-card.module.css";

function tilt(event: React.PointerEvent<HTMLElement>) {
  if (prefersCalm()) return;
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  event.currentTarget.style.cssText = `--ry:${(x - 0.5) * 22}deg;--rx:${(0.5 - y) * 18}deg;--x:${x * 100}%;--y:${y * 100}%;--shine:1`;
}

/** Carta grande que inclina e brilha com o cursor. Quem a usa define `perspective`, a largura e, se quiser, `--lean`. `preview` mostra a imagem pequena, já baixada, até a grande chegar. */
export function HoloCard({ card, preview = false }: { card: Card; preview?: boolean }) {
  return (
    <span
      className={styles.card}
      onPointerMove={tilt}
      onPointerLeave={(event) => (event.currentTarget.style.cssText = "")}
    >
      {preview && card.image && <CardImage card={card} eager className="absolute inset-0" />}
      {card.image ? (
        <Image
          src={cardImageUrl(card.image, "high")}
          alt={`Carta ${card.name}`}
          width={600}
          height={838}
          sizes="330px"
          loading="eager"
          className="relative w-full"
        />
      ) : (
        <CardImage card={card} />
      )}
    </span>
  );
}
