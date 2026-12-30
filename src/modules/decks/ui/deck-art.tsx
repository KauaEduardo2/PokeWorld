import Image from "next/image";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Card } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";

/** Pokémon à frente da carta, no canto direito de uma cena. Sem carta, a cena fica só com a paisagem. */
export function DeckArt({ cover }: { cover: Card | null | undefined }) {
  if (!cover) return null;
  return (
    <div aria-hidden="true">
      <div className="absolute top-6 right-6 w-[34%] max-w-36 rotate-6">
        <CardImage card={cover} quality="high" className="shadow-xl" />
      </div>
      {cover.pokemonId !== null && (
        <Image
          src={artworkUrl(cover.pokemonId)}
          alt=""
          width={320}
          height={320}
          className="absolute top-6 right-[24%] size-36 object-contain object-bottom drop-shadow-lg md:top-4 md:right-28 md:size-44"
        />
      )}
    </div>
  );
}
