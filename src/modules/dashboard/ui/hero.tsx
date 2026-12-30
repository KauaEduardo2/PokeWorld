"use client";

import Image from "next/image";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { cardImageUrl } from "@/integrations/card-images";
import { PokeBall } from "@/shared/ui/poke-ball";
import { useWorkspace } from "@/modules/workspace/store";
import { Scene } from "@/shared/ui/scene";
import { useClimate } from "./climate";
import styles from "./hero.module.css";

function tilt(event: React.PointerEvent<HTMLElement>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  event.currentTarget.style.cssText = `--ry:${(x - 0.5) * 22}deg;--rx:${(0.5 - y) * 18}deg;--x:${x * 100}%;--y:${y * 100}%;--shine:1`;
}

export function Hero({ title, profit, change }: { title: string; profit: string; change: string }) {
  const { deck, cover, choose } = useClimate();
  const { bestOfMonth, cardIndex } = useWorkspace();
  const best = bestOfMonth.slice(0, 4).map((option) => ({ ...option, pokemonId: cardIndex.get(option.coverCardId ?? "")?.pokemonId }));

  return (
    <Scene className="p-6 md:min-h-[440px] md:p-9">
      <div className="relative z-10 flex flex-col justify-between gap-10 md:min-h-[368px]">
        <h1 className="text-lg font-semibold">{title}</h1>
        <div>
          <p className="text-[clamp(44px,6vw,80px)] leading-none font-semibold tracking-[-0.045em]">{profit}</p>
          <p className="mt-3 text-lg text-tone transition-colors duration-500">{change}</p>
          {best.length > 0 && <h2 className="mt-6 text-sm text-tone transition-colors duration-500">Decks mais vendidos do mês</h2>}
          <div className="mt-2 flex gap-1.5">
            {best.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={option.key === deck?.key}
                aria-label={`${option.name}, ${option.sold} vendidos`}
                title={`${option.name}, ${option.sold} vendidos`}
                onClick={() => choose(option.key)}
                className="size-[58px] cursor-pointer rounded-[18px] border-2 border-transparent bg-white/65 p-1 transition-[transform,border-color,background-color] duration-200 hover:-translate-y-1 active:scale-[0.96] aria-pressed:border-tone aria-pressed:bg-white"
              >
                {option.pokemonId ? (
                  <Image src={artworkUrl(option.pokemonId)} alt="" width={64} height={64} className="size-full object-contain" />
                ) : (
                  <PokeBall className="mx-auto size-7 opacity-50 grayscale" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      {deck && cover && (
        <div className={styles.stage}>
          <div className={styles.cardSlot}>
            <span className={styles.card} onPointerMove={tilt} onPointerLeave={(event) => (event.currentTarget.style.cssText = "")}>
              {cover.image && <Image src={cardImageUrl(cover.image, "high")} alt={`Carta ${cover.name}`} width={416} height={573} loading="eager" />}
            </span>
          </div>
          {/* A chave refaz a entrada a cada troca de deck. */}
          {cover.pokemonId && <Image key={deck.key} src={artworkUrl(cover.pokemonId)} alt="" width={475} height={475} loading="eager" className={styles.pokemon} />}
        </div>
      )}
    </Scene>
  );
}
