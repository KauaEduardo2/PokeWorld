"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { deliveriesFor, evolutionTitle, formAt, type Evolution, type Mascot } from "@/modules/mascot/domain/mascot";
import { EvolutionStage } from "@/modules/mascot/ui/evolution-stage";
import { MascotArt } from "@/modules/mascot/ui/mascot-art";
import { partnerTone } from "@/modules/mascot/ui/use-partner";
import { Dialog } from "@/shared/ui/dialog";
import { prefersCalm } from "@/shared/ui/motion";
import { badges } from "../domain/badge";
import type { Prize } from "../server/badges";
import type { Celebration as Occasion } from "../server/celebration";
import { animateCelebration } from "./animate-celebration";
import { BadgeArt } from "./badge-art";
import { BadgeCase } from "./badge-case";
import styles from "./celebration.module.css";
import { useCelebration } from "./use-celebration";

const CLOSE_AFTER_MS = 7000;

/** A comemoração de insígnias novas e da evolução do parceiro, em qualquer página do sistema. */
export function Celebration({ mascot }: { mascot: Mascot | null }) {
  const { current, close } = useCelebration();
  return current && <CelebrationDialog occasion={current} mascot={mascot} onClose={close} />;
}

function describePrize({ fresh: ids }: Prize) {
  const fresh = badges.filter(({ id }) => ids.includes(id));
  const [only] = fresh;
  return fresh.length === 1
    ? { title: `Insígnia ${only!.name}`, text: only!.achieved }
    : {
        title: `${fresh.length} insígnias novas`,
        text: new Intl.ListFormat("pt-BR").format(fresh.map(({ name }) => name)),
      };
}

const describeEvolution = (evolution: Evolution) => ({
  title: evolutionTitle(evolution),
  text: `Você já entregou ${deliveriesFor[evolution.to]} decks.`,
});

/** Uma janela só: primeiro as insígnias, depois a evolução. */
function CelebrationDialog({
  occasion,
  mascot,
  onClose,
}: {
  occasion: Occasion;
  mascot: Mascot | null;
  onClose: () => void;
}) {
  const { evolution, fresh } = occasion;
  const [evolving, setEvolving] = useState(fresh.length === 0);
  const [staying, setStaying] = useState(false);
  /** A evolução espera as imagens: a contagem para fechar só começa com ela. */
  const [started, setStarted] = useState(!evolving);
  const shown = evolving ? evolution : null;
  const { title, text } = shown ? describeEvolution(shown) : describePrize(occasion);

  // Fechar as insígnias leva à evolução, que não se repete.
  function next() {
    if (evolving || !evolution) return onClose();
    setEvolving(true);
    setStarted(false);
    setStaying(false);
  }

  const advance = useEffectEvent(next);
  // Segue sozinha, menos para quem pediu calma ou começou a usar a janela.
  useEffect(() => {
    if (staying || !started || prefersCalm()) return;
    let timer = 0;
    // Com a página escondida ninguém a vê: a contagem recomeça na volta.
    const restart = () => {
      window.clearTimeout(timer);
      if (document.visibilityState === "visible") timer = window.setTimeout(() => advance(), CLOSE_AFTER_MS);
    };
    restart();
    document.addEventListener("visibilitychange", restart);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [staying, started]);

  const stay = () => setStaying(true);
  return (
    // A chave abre outra janela nativa em cada passo: leva o foco ao botão, e o leitor de tela ouve o que mudou.
    <Dialog key={String(evolving)} label={`${title}. ${text}`} onClose={next} size="narrow">
      <div
        className="p-3.5 pb-6 text-center"
        onKeyDown={stay}
        onPointerDown={stay}
        onPointerMove={(event) => (event.movementX || event.movementY) && stay()}
      >
        {shown ? (
          <EvolutionParty evolution={shown} text={text} onStart={() => setStarted(true)} />
        ) : (
          <BadgeParty
            prize={occasion}
            cheering={evolution ? { id: evolution.id, stage: evolution.from } : mascot}
            title={title}
            text={text}
          />
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-primary min-h-12" onClick={next}>
            Continuar
          </button>
          {fresh.length > 0 && (evolving || !evolution) && (
            <Link href="/insignias" className="btn-secondary min-h-12" onClick={onClose}>
              Ver estojo
            </Link>
          )}
        </div>
      </div>
    </Dialog>
  );
}

function BadgeParty({
  prize,
  cheering,
  title,
  text,
}: {
  prize: Prize;
  cheering: Mascot | null;
  title: string;
  text: string;
}) {
  const felt = useRef<HTMLUListElement>(null);
  useEffect(() => (felt.current && !prefersCalm() ? animateCelebration(felt.current) : undefined), []);
  return (
    <>
      <div aria-hidden="true">
        {cheering && (
          <div className={styles.cheering}>
            <MascotArt form={formAt(cheering.id, cheering.stage)} size={144} className={styles.jump} />
          </div>
        )}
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
      <p className={`mt-1.5 px-2 text-balance ${prize.fresh.length === 1 ? "text-ink-soft" : "font-semibold"}`}>
        {text}
      </p>
    </>
  );
}

function EvolutionParty({ evolution, text, onStart }: { evolution: Evolution; text: string; onStart: () => void }) {
  return (
    <div style={partnerTone(evolution.id)}>
      <EvolutionStage evolution={evolution} onReady={onStart} />
      <p className="mt-1.5 px-2 text-ink-soft">{text}</p>
    </div>
  );
}
