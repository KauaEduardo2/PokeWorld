import Image from "next/image";
import { energySymbols } from "@/integrations/energy-symbols";

/** Símbolo do tipo de energia. Só decoração: quem o usa escreve o nome. */
export function EnergySymbol({
  type,
  size,
  className = "",
  style,
}: {
  type: string;
  size: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { url, x, y, diameter, ratio } = energySymbols[type] ?? energySymbols.colorless!;
  const width = size / diameter;
  return (
    <span
      aria-hidden="true"
      className={`relative block shrink-0 overflow-hidden rounded-full bg-line ${className}`}
      style={{ width: size, height: size, ...style }}
    >
      <Image
        src={url}
        alt=""
        width={Math.ceil(width)}
        height={Math.ceil(width * ratio)}
        className="absolute max-w-none"
        style={{ width, height: width * ratio, left: size / 2 - x * width, top: size / 2 - y * width * ratio }}
      />
    </span>
  );
}
