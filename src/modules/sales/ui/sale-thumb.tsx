import Image from "next/image";
import { cardImageUrl } from "@/integrations/card-images";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Card } from "@/modules/catalog/domain/card";
import { PokeBall } from "@/shared/ui/poke-ball";

/** Miniatura da venda na lista: o desenho do Pokémon; sem ele, a carta inteira. */
export function SaleThumb({ cover, className = "" }: { cover: Card | undefined; className?: string }) {
  return (
    <span aria-hidden="true" className={`grid size-14 shrink-0 place-items-center ${className}`}>
      {cover?.pokemonId ? (
        <Image
          src={artworkUrl(cover.pokemonId)}
          alt=""
          width={112}
          height={112}
          className="size-full object-contain drop-shadow-sm"
        />
      ) : cover?.image ? (
        <Image
          src={cardImageUrl(cover.image)}
          alt=""
          width={245}
          height={337}
          className="h-full w-auto rounded-[3px] outline outline-black/10"
        />
      ) : (
        <PokeBall className="size-7 opacity-40 grayscale" />
      )}
    </span>
  );
}
