"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { EnergyBurst, EnergyMotes } from "@/modules/catalog/ui/energy-effects";
import { prefersCalm } from "@/shared/ui/motion";
import styles from "./team.module.css";

/** `x`, `y` e `size` em porcentagem do espaço do grupo; `feet`, do próprio desenho, que tem sobra embaixo dos pés. */
type Name = "charizard" | "dragapult" | "gardevoir" | "gengar" | "lucario" | "squirtle";
type Member = {
  name: Name;
  pokemonId: number;
  type: string;
  arrival: string | undefined;
  x: number;
  y: number;
  size: number;
  feet: number;
  depth: number;
  flies?: boolean;
  mirrored?: boolean;
};

/** De trás para a frente, na ordem em que chegam. Lista fixa: a tela é aberta a quem não entrou. */
const members: readonly Member[] = [
  { name: "charizard", pokemonId: 6, type: "fire", arrival: styles.swoop, x: 52, y: 22, size: 68, feet: 14, depth: 20 },
  {
    name: "dragapult",
    pokemonId: 887,
    type: "dragon",
    arrival: styles.dash,
    x: 17,
    y: 50,
    size: 43,
    feet: 7,
    depth: 15,
    flies: true,
    mirrored: true,
  },
  {
    name: "gardevoir",
    pokemonId: 282,
    type: "psychic",
    arrival: styles.teleport,
    x: 83,
    y: 13,
    size: 45,
    feet: 5,
    depth: 26,
    mirrored: true,
  },
  {
    name: "gengar",
    pokemonId: 94,
    type: "darkness",
    arrival: styles.surface,
    x: 21,
    y: 8,
    size: 40,
    feet: 5,
    depth: 30,
  },
  {
    name: "lucario",
    pokemonId: 448,
    type: "fighting",
    arrival: styles.leap,
    x: 50,
    y: 1,
    size: 52,
    feet: 5,
    depth: 36,
    mirrored: true,
  },
  {
    name: "squirtle",
    pokemonId: 7,
    type: "water",
    arrival: styles.roll,
    x: 75,
    y: -1,
    size: 29,
    feet: 5,
    depth: 44,
    mirrored: true,
  },
];
const energies = members.map(({ type }) => type);

/** Espera máxima pelas imagens antes de começar: uma lenta não segura as outras. */
const PATIENCE = 1200;

export type TeamHandle = { shakeHeads: () => void; cheer: () => void };

const hop: Keyframe[] = [
  {},
  { transform: "scale(1.1, 0.84)", offset: 0.14 },
  { transform: "translateY(-20%) scale(0.94, 1.07)", offset: 0.46, easing: "ease-in" },
  { transform: "scale(1.08, 0.88)", offset: 0.78 },
  {},
];
const headShake: Keyframe[] = [
  {},
  { transform: "translateY(3%) scale(1.05, 0.9) rotate(-4deg)", offset: 0.25 },
  { transform: "translateY(3%) scale(1.05, 0.9) rotate(4deg)", offset: 0.5 },
  { transform: "scale(1.04, 0.92) rotate(-3deg)", offset: 0.75 },
  {},
];

/** O grupo no campo. `lookAway`: a pessoa está no campo da senha, e eles se viram. */
export function Team({ ref, lookAway }: { ref?: React.Ref<TeamHandle>; lookAway: boolean }) {
  const group = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState<Partial<Record<Name, "loaded" | "failed">>>({});
  const [impatient, setImpatient] = useState(false);
  const started = impatient || Object.keys(settled).length === members.length;

  useEffect(() => {
    const timer = setTimeout(() => setImpatient(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);

  useImperativeHandle(ref, () => {
    const everyone = (frames: Keyframe[], step: number) => {
      if (prefersCalm()) return;
      group.current
        ?.querySelectorAll("[data-body]")
        .forEach((body, place) => body.animate(frames, { duration: 620, delay: place * step, easing: "ease-out" }));
    };
    return { shakeHeads: () => everyone(headShake, 35), cheer: () => everyone(hop, 50) };
  }, []);

  return (
    <>
      <EnergyMotes types={energies} count={9} size={22} rise="-58cqh" />
      <div ref={group} className={styles.team} data-look-away={lookAway || undefined}>
        {members.map((member, place) => (
          <Pokemon
            key={member.name}
            member={member}
            place={place}
            here={started && settled[member.name] === "loaded"}
            onSettled={(result) => setSettled((all) => ({ ...all, [member.name]: result }))}
          />
        ))}
      </div>
    </>
  );
}

type PokemonProps = { member: Member; place: number; here: boolean; onSettled: (result: "loaded" | "failed") => void };

function Pokemon({ member, place, here, onSettled }: PokemonProps) {
  const body = useRef<HTMLDivElement>(null);
  const [taps, setTaps] = useState(0);

  function jump() {
    if (prefersCalm()) return;
    body.current?.animate(hop, { duration: 620, easing: "ease-out" });
    setTaps((count) => count + 1);
  }

  const spot = { width: `${member.size}%`, left: `${member.x - member.size / 2}%`, bottom: `${member.y}%` };

  return (
    <>
      <div
        className={styles.member}
        data-pokemon={member.name}
        data-here={here || undefined}
        data-depth={member.depth}
        style={{ "--place": place, ...spot } as React.CSSProperties}
      >
        {!member.flies && <div className={styles.shadow} style={{ bottom: `${member.feet - 3}%` }} />}
        {/* Um elemento por movimento, para chegar, virar, pular e respirar não disputarem o mesmo transform. */}
        <div className={`${styles.enter} ${member.arrival}`}>
          <div className={styles.turn}>
            <div ref={body} data-body className={styles.body}>
              <div className={member.flies ? styles.float : styles.breathe}>
                <Image
                  src={artworkUrl(member.pokemonId)}
                  alt=""
                  width={475}
                  height={475}
                  sizes={`(min-width: 640px) and (min-aspect-ratio: 1/1) ${Math.round(member.size * 0.56)}vw, ${Math.round(member.size * 0.94)}vw`}
                  loading="eager"
                  draggable={false}
                  // Imagem que falhou antes de o script carregar também passa por aqui.
                  onLoad={(event) => onSettled(event.currentTarget.naturalWidth > 0 ? "loaded" : "failed")}
                  onError={() => onSettled("failed")}
                  className={`size-full ${member.mirrored ? "-scale-x-100" : ""}`}
                />
              </div>
            </div>
          </div>
        </div>
        {here && <span className={styles.touch} onClick={jump} />}
      </div>
      {/* Fora do Pokémon, para as energias passarem na frente de todo o grupo. */}
      {taps > 0 && (
        <div data-burst className={styles.burst} style={spot}>
          <EnergyBurst key={taps} types={[member.type]} count={9} size={22} spread={130} fall={160} />
        </div>
      )}
    </>
  );
}
