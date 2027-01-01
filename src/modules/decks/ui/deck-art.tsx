import Image from "next/image";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Card } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";

type DeckArtProps = {
  cover: Card | null | undefined;
  quality?: "low" | "high";
  cardClass?: string;
  pokemonClass?: string;
};

/** Pokémon à frente da carta, no canto direito de uma cena. Sem carta, a cena fica só com a paisagem. As classes trocam lugar e tamanho. */
export function DeckArt({
  cover,
  quality = "high",
  cardClass = "top-6 right-6 w-[34%] max-w-36 rotate-6",
  pokemonClass = "top-6 right-[24%] size-36 md:top-4 md:right-28 md:size-44",
}: DeckArtProps) {
  if (!cover) return null;
  return (
    <div aria-hidden="true">
      <div className={`absolute ${cardClass}`}>
        <CardImage card={cover} quality={quality} className="shadow-xl" />
      </div>
      {cover.pokemonId !== null && (
        <Image
          key={cover.pokemonId} // refaz a entrada animada, onde houver
          src={artworkUrl(cover.pokemonId)}
          alt=""
          width={320}
          height={320}
          className={`absolute object-contain object-bottom drop-shadow-lg ${pokemonClass}`}
        />
      )}
    </div>
  );
}
