"use client";

import { useRef } from "react";
import { BallOutline } from "@/shared/ui/poke-ball";
import { Sky, type Cloud } from "@/shared/ui/sky";
import styles from "./scenery.module.css";
import { useTabHidden, useTimeOfDay } from "./use-browser";
import { useDepth } from "./use-depth";

const clouds: readonly Cloud[] = [
  { top: "7%", width: "clamp(84px, 21cqw, 210px)", opacity: 0.95, rest: 24, seconds: 90, start: 30 },
  { top: "20%", width: "clamp(48px, 12cqw, 120px)", opacity: 0.8, rest: 68, seconds: 70, start: 52 },
  { top: "13%", width: "clamp(60px, 15cqw, 150px)", opacity: 0.85, rest: 84, seconds: 110, start: 84 },
  { top: "33%", width: "clamp(36px, 9cqw, 90px)", opacity: 0.65, rest: 6, seconds: 60, start: 12 },
];

/** De 0 a 1, sempre o mesmo para cada lugar e igual no servidor e no navegador: só multiplica. */
const scatter = (place: number, step: number) => Math.round(((place * step) % 1) * 1000) / 1000;

const stars = Array.from({ length: 70 }, (_, place) => ({
  x: Math.round(scatter(place + 1, 0.618034) * 1000),
  y: Math.round(scatter(place + 1, 0.754878) * 400),
  r: 0.8 + Math.round(scatter(place, 0.569841) * 14) / 10,
}));

/** Seis folhas por moita, cada uma com altura e inclinação próprias. */
const tuft = (place: number) =>
  Array.from({ length: 6 }, (_, blade) => {
    const x = 8 + blade * 11;
    const tip = x + (blade - 2.5) * 6 + Math.round(scatter(place * 7 + blade, 0.618034) * 8);
    const top = 6 + Math.round(scatter(place * 5 + blade, 0.754878) * 26);
    return `M${x - 5} 62Q${x} 40 ${tip} ${top}Q${x + 5} 42 ${x + 6} 62z`;
  }).join("");
const tufts = Array.from({ length: 20 }, (_, place) => ({
  path: tuft(place),
  left: Math.round(place * 52 + scatter(place, 0.618034) * 30 - 40) / 10,
}));

/** O campo, nas cores da hora. `children` fica entre os morros e a grama; sem ninguém, tudo fica parado. */
export function Scenery({ className, children }: { className: string | undefined; children?: React.ReactNode }) {
  const scene = useRef<HTMLDivElement>(null);
  const time = useTimeOfDay();
  const hidden = useTabHidden();
  const alive = Boolean(children);
  useDepth(scene, alive);

  return (
    <div
      ref={scene}
      aria-hidden="true"
      className={`${styles.scenery} ${className}`}
      data-time={time}
      data-still={!alive || hidden || undefined}
      // Apertar o mouse no cenário não tira o foco do campo que a pessoa está usando.
      onMouseDown={(event) => event.preventDefault()}
    >
      <div className={`${styles.layer} ${styles.stars}`} data-depth="2">
        <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMin slice" className="size-full" fill="#fff">
          {stars.map((star, place) => (
            <circle key={place} cx={star.x} cy={star.y} r={star.r} />
          ))}
        </svg>
      </div>
      <div className={styles.layer} data-depth="4">
        <BallOutline className={styles.sun} />
      </div>
      <div className={`${styles.layer} ${styles.clouds}`} data-depth="7">
        <Sky clouds={clouds} />
      </div>
      <Hill
        depth={9}
        height="66%"
        fill="var(--far)"
        d="M0 150C110 60 190 40 300 120S500 10 660 70 930 0 1200 100V400H0z"
      />
      <Hill
        depth={14}
        height="52%"
        fill="var(--middle)"
        d="M0 110C170 10 320 90 470 120S760 20 900 70 1090 40 1200 120V400H0z"
      />
      <Hill depth={20} height="37%" fill="var(--near)" d="M0 190C230 90 420 20 640 30S1010 100 1200 180V400H0z" />
      {children}
      <Hill depth={56} height="12%" fill="var(--ground)" d="M0 240C260 80 480 280 700 200S1020 80 1200 200V400H0z" />
      <div className={styles.layer} data-depth="70">
        {tufts.map(({ path, left }, place) => (
          <svg
            key={place}
            viewBox="0 0 76 60"
            className={styles.tuft}
            style={
              {
                left: `${left}%`,
                animationDuration: `${3 + (place % 5) * 0.4}s`,
                animationDelay: `${-place * 0.7}s`,
                "--lean": place % 2 ? "5deg" : "-4deg",
              } as React.CSSProperties
            }
          >
            <path d={path} />
          </svg>
        ))}
      </div>
    </div>
  );
}

const Hill = ({ depth, height, fill, d }: { depth: number; height: string; fill: string; d: string }) => (
  <div className={styles.layer} data-depth={depth}>
    <svg viewBox="0 0 1200 400" preserveAspectRatio="none" className={styles.hill} style={{ height }}>
      <path d={d} style={{ fill }} />
    </svg>
  </div>
);
