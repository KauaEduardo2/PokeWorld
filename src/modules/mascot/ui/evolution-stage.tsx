import { useEffect, useEffectEvent, useState } from "react";
import { Scene } from "@/shared/ui/scene";
import { GOLD } from "@/shared/ui/tone";
import { evolutionTitle, evolvingTitle, formAt, type Evolution } from "../domain/mascot";
import styles from "./evolution-stage.module.css";
import { growth, MascotArt } from "./mascot-art";

const sparks = Array.from({ length: 12 }, (_, index) => {
  const angle = (Math.PI * 2 * index) / 12 + 0.2;
  const reach = index % 2 ? 200 : 150;
  return {
    "--x": `${(Math.cos(angle) * reach).toFixed(0)}px`,
    "--y": `${(Math.sin(angle) * reach * 0.8).toFixed(0)}px`,
  } as React.CSSProperties;
});

/** Imagem que não responde não segura a evolução, que não se repete. */
const PATIENCE_MS = 4000;

/**
 * O momento da evolução: vira silhueta, alterna as duas formas, brilha e aparece na nova. O título muda junto, e o leitor de tela ouve só o final.
 * Espera as imagens para começar, e então avisa por `onReady`. Sem animação, já mostra a forma nova.
 */
export function EvolutionStage({ evolution, onReady }: { evolution: Evolution; onReady: () => void }) {
  const { id, from, to } = evolution;
  const [loaded, setLoaded] = useState(0);
  const [tired, setTired] = useState(false);
  const ready = loaded >= 2 || tired;
  const before = formAt(id, from);
  const after = formAt(id, to);
  const tellReady = useEffectEvent(onReady);
  useEffect(() => {
    if (ready) tellReady();
  }, [ready]);
  useEffect(() => {
    const timer = window.setTimeout(() => setTired(true), PATIENCE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const settle = () => setLoaded((count) => count + 1);
  return (
    <>
      <div aria-hidden="true">
        <Scene ball={false} className={`h-80 ${styles.stage} ${ready ? "" : styles.waiting}`}>
          <div className={styles.night} />
          <div className={styles.glow} />
          {sparks.map((style, index) => (
            <svg key={index} viewBox="0 0 24 24" className={styles.spark} style={style}>
              <path fill={GOLD} d="M12 0Q13 11 24 12 13 13 12 24 11 13 0 12 11 11 12 0Z" />
            </svg>
          ))}
          <div className={styles.forms} style={{ "--before": growth[from] / growth[to] } as React.CSSProperties}>
            <div className={styles.before}>
              <MascotArt form={before} size={256} onSettled={settle} />
            </div>
            <div className={styles.after}>
              <MascotArt form={after} size={256} onSettled={settle} />
            </div>
            <div className={styles.beforeLight}>
              <MascotArt form={before} size={256} look="light" />
            </div>
            <div className={styles.afterLight}>
              <MascotArt form={after} size={256} look="light" />
            </div>
          </div>
        </Scene>
      </div>
      <h2
        className={`mt-6 text-[27px] leading-tight font-semibold tracking-tight ${styles.title} ${ready ? "" : styles.waiting}`}
      >
        <span aria-hidden="true" className={styles.titleBefore}>
          {evolvingTitle(evolution)}
        </span>
        <span className={styles.titleAfter}>{evolutionTitle(evolution)}</span>
      </h2>
    </>
  );
}
