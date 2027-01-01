import Image from "next/image";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { PokeBall } from "@/shared/ui/poke-ball";
import { Scene } from "@/shared/ui/scene";
import { TEAM_SIZE } from "@/modules/decks/domain/team";
import styles from "./wishlist-scene.module.css";

/** Topo da página: um time de seis Poké Bolas, de onde saem os Pokémon da lista. */
export function WishlistScene({ pokemonIds }: { pokemonIds: readonly number[] }) {
  return (
    <Scene className="mb-8 flex min-h-56 flex-col justify-between gap-6 p-6 md:min-h-68 md:p-8">
      <div className="relative z-10">
        <h1 className="text-4xl font-semibold tracking-tight">Wishlist</h1>
        <p className="mt-2 max-w-md text-tone transition-colors duration-500">
          Cole algumas cartas e gere uma imagem com elas lado a lado, em fundo transparente.
        </p>
      </div>
      <div aria-hidden="true" className="flex items-end justify-between">
        {Array.from({ length: TEAM_SIZE }, (_, slot) => {
          const pokemonId = pokemonIds[slot];
          return (
            <span key={pokemonId ?? `bola-${slot}`} className="flex h-14 flex-1 items-end justify-center md:h-28">
              {pokemonId === undefined ? (
                <PokeBall className="size-6 md:size-9" />
              ) : (
                <Image
                  src={artworkUrl(pokemonId)}
                  alt=""
                  width={224}
                  height={224}
                  loading="eager"
                  className={`size-14 object-contain object-bottom drop-shadow-lg md:size-28 ${styles.pokemon}`}
                />
              )}
            </span>
          );
        })}
      </div>
    </Scene>
  );
}
