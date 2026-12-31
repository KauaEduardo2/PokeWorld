"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Dialog } from "@/shared/ui/dialog";
import { prefersCalm } from "@/shared/ui/motion";
import { badges } from "../domain/badge";
import type { Prize } from "../server/badges";
import { animateCelebration } from "./animate-celebration";
import { BadgeArt } from "./badge-art";
import { BadgeCase } from "./badge-case";
import styles from "./celebration.module.css";
import { useCelebration } from "./use-celebration";

const CLOSE_AFTER_MS = 7000;

/** A comemoração de insígnias novas, em qualquer página do sistema. */
export function Celebration() {
  const { prize, close } = useCelebration();
  return prize && <CelebrationDialog prize={prize} onClose={close} />;
}

function CelebrationDialog({ prize, onClose }: { prize: Prize; onClose: () => void }) {
  const felt = useRef<HTMLUListElement>(null);
  const [staying, setStaying] = useState(false);
  const fresh = badges.filter(({ id }) => prize.fresh.includes(id));
  const [first] = fresh;
  const title = fresh.length === 1 ? `Insígnia ${first!.name}` : `${fresh.length} insígnias novas`;
  const text = fresh.length === 1 ? first!.achieved : new Intl.ListFormat("pt-BR").format(fresh.map(({ name }) => name));

  useEffect(() => (felt.current && !prefersCalm() ? animateCelebration(felt.current) : undefined), []);

  const close = useEffectEvent(onClose);
  // Fecha sozinha, menos para quem pediu calma ou começou a usar a janela.
  useEffect(() => {
    if (staying || prefersCalm()) return;
    let timer = 0;
    // Com a página escondida ninguém a vê: a contagem recomeça na volta.
    const restart = () => {
      window.clearTimeout(timer);
      if (document.visibilityState === "visible") timer = window.setTimeout(() => close(), CLOSE_AFTER_MS);
    };
    restart();
    document.addEventListener("visibilitychange", restart);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [staying]);

  const stay = () => setStaying(true);
  return (
    <Dialog label={`${title}. ${text}`} onClose={onClose} size="narrow">
      <div className="p-3.5 pb-6 text-center" onKeyDown={stay} onPointerDown={stay} onPointerMove={(event) => (event.movementX || event.movementY) && stay()}>
        <div aria-hidden="true">
          <BadgeCase ref={felt} small className={styles.felt!}>
            {badges.map(({ id }) => {
              const isFresh = prize.fresh.includes(id);
              return (
                <li key={id} className={`${styles.slot} ${isFresh ? styles.fresh : ""}`}>
                  <BadgeArt id={id} look="hole" />
                  {isFresh ? (
                    <div data-coin className={styles.coin}>
                      <BadgeArt id={id} glint={styles.glint} />
                      <BadgeArt id={id} look="back" className={styles.back} />
                    </div>
                  ) : (
                    prize.owned.includes(id) && (
                      <div data-owned>
                        <BadgeArt id={id} />
                      </div>
                    )
                  )}
                </li>
              );
            })}
            <li data-halo className={styles.halo} />
          </BadgeCase>
        </div>
        <h2 className="mt-8 text-[27px] leading-tight font-semibold tracking-tight">{title}</h2>
        <p className={`mt-1.5 px-2 text-balance ${fresh.length === 1 ? "text-ink-soft" : "font-semibold"}`}>{text}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-primary min-h-12" onClick={onClose}>
            Continuar
          </button>
          <Link href="/insignias" className="btn-secondary min-h-12" onClick={onClose}>
            Ver estojo
          </Link>
        </div>
      </div>
    </Dialog>
  );
}
