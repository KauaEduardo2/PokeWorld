import Image from "next/image";
import { createPortal } from "react-dom";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Card } from "@/modules/catalog/domain/card";
import { TEAM_SIZE } from "@/modules/decks/domain/team";
import { menuCornerId } from "@/shared/ui/menu-corner";
import { PokeBall } from "@/shared/ui/poke-ball";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import styles from "./deck-builder.module.css";

/** Time do deck no canto do menu: até seis Pokémon saem das Poké Bolas. Só decoração. */
export function MenuTeam({ team, cover }: { team: readonly Card[]; cover: Card | null }) {
  const corner = document.getElementById(menuCornerId);
  if (!corner) return null;
  return createPortal(
    <div
      aria-hidden="true"
      style={toneStyle(toneOf(cover))}
      className="mb-3 rounded-3xl bg-linear-to-b from-sky from-55% to-hill to-55% px-2 pt-3.5 pb-2.5"
    >
      <div className={`grid grid-cols-3 gap-1 ${styles.team}`}>
        {Array.from({ length: TEAM_SIZE }, (_, place) => {
          const pokemonId = team[place]?.pokemonId;
          return (
            <span
              key={pokemonId ?? `bola-${place}`}
              style={{ "--place": place } as React.CSSProperties}
              className="grid h-12.5 place-items-end justify-center"
            >
              {pokemonId ? (
                <Image
                  src={artworkUrl(pokemonId)}
                  alt=""
                  width={100}
                  height={100}
                  className="size-12.5 object-contain object-bottom drop-shadow-md"
                />
              ) : (
                <PokeBall className="mb-1.5 size-5.5" />
              )}
            </span>
          );
        })}
      </div>
    </div>,
    corner,
  );
}
