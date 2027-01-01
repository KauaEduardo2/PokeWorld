import Image from "next/image";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { companions } from "../domain/companions";
import { Scene } from "@/shared/ui/scene";

/** Silhuetas de Pokémon caminhando no rodapé. */
export function Trail() {
  return (
    <Scene className="mt-9 flex h-32 items-end justify-evenly pb-5 md:h-48 md:pb-8">
      {Object.entries(companions).flatMap(([pokemonId, companionId]) => [
        <Image
          key={pokemonId}
          src={artworkUrl(Number(pokemonId))}
          alt=""
          width={128}
          height={128}
          className="size-14 object-contain opacity-35 brightness-0 md:size-28"
        />,
        <Image
          key={companionId}
          src={artworkUrl(companionId)}
          alt=""
          width={96}
          height={96}
          className="size-8 object-contain opacity-35 brightness-0 md:size-16"
        />,
      ])}
    </Scene>
  );
}
