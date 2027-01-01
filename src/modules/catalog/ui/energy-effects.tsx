import { EnergySymbol } from "./energy-symbol";
import styles from "./energy-effects.module.css";

type MotesProps = { types: readonly string[]; count?: number; size?: number; rise?: string; className?: string };

/** Energias subindo por uma cena. */
export const EnergyMotes = ({ types, count = 7, size = 16, rise = "-210px", className = "" }: MotesProps) =>
  Array.from({ length: count }, (_, place) => (
    <EnergySymbol
      key={place}
      type={types[place % types.length] ?? "colorless"}
      size={size}
      className={`${styles.mote} ${className}`}
      style={
        {
          position: "absolute",
          left: `${6 + Math.round((place * 98) / count)}%`,
          animationDelay: `${-place * 2.3}s`,
          animationDuration: `${6 + (place % 3) * 1.7}s`,
          "--sway": place % 2 ? "26px" : "-22px",
          "--rise": rise,
        } as React.CSSProperties
      }
    />
  ));

type BurstProps = { types: readonly string[]; count?: number; size?: number; spread?: number; fall?: number };

/** Energias que saltam uma vez do meio de quem as contém. Posições fixas, espalhadas pelo ângulo áureo. */
export const EnergyBurst = ({ types, count = 24, size = 24, spread = 230, fall = 380 }: BurstProps) =>
  Array.from({ length: count }, (_, place) => (
    <EnergySymbol
      key={place}
      type={types[place % types.length] ?? "colorless"}
      size={size}
      className={styles.spark}
      style={
        {
          position: "absolute",
          animationDelay: `${place * 14}ms`,
          "--x": `${Math.round(Math.sin(place * 2.4) * spread)}px`,
          "--up": `${-90 - ((place * 37) % 130)}px`,
          "--fall": `${fall}px`,
        } as React.CSSProperties
      }
    />
  ));
