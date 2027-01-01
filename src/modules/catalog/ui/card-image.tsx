import Image from "next/image";
import { cardImageUrl } from "@/integrations/card-images";
import type { Card } from "../domain/card";

const energyColors: Record<string, string> = {
  "Psychic Energy": "#7a5aa6",
  "Fire Energy": "#c4472f",
  "Darkness Energy": "#33424d",
  "Fighting Energy": "#a4562a",
  "Metal Energy": "#66727a",
  "Grass Energy": "#3f7d3a",
  "Water Energy": "#2c74b3",
  "Lightning Energy": "#8a6a00",
};

type CardImageProps = {
  card: Card;
  quality?: "low" | "high";
  className?: string;
  /** Para carta que se move: carrega já e entra na tela pronta, sem piscar. */
  eager?: boolean;
};

/** Imagem da carta. Sem imagem em nenhuma fonte, mostra uma arte própria com nome e número. */
export function CardImage({ card, quality = "low", className = "", eager = false }: CardImageProps) {
  const shape = `aspect-[63/88] w-full rounded-[4.6%/3.4%] ${className}`;
  if (!card.image) {
    return (
      <span
        aria-hidden="true"
        style={{ background: energyColors[card.nameEn] ?? "#5b616e" }}
        className={`@container flex flex-col items-center justify-center gap-[6%] p-[8%] text-center text-white ${shape}`}
      >
        <svg viewBox="0 0 24 24" className="w-2/5" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h6M15 12h6" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span className="text-[11cqw] leading-tight font-semibold">{card.name}</span>
      </span>
    );
  }
  const [width, height] = quality === "high" ? [600, 825] : [245, 337];
  return (
    <Image
      src={cardImageUrl(card.image, quality)}
      alt=""
      width={width}
      height={height}
      className={shape}
      {...(eager && { loading: "eager", decoding: "sync" })}
    />
  );
}
