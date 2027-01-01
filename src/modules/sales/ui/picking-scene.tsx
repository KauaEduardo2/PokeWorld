import Image from "next/image";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Card } from "@/modules/catalog/domain/card";
import { Scene } from "@/shared/ui/scene";
import type { Sale } from "../domain/sale";
import styles from "./picking-scene.module.css";

type PickingSceneProps = {
  sale: Pick<Sale, "id" | "deckName" | "customer">;
  cover: Card | undefined;
  done: number;
  complete: boolean;
};

/** Topo da montagem: o Pokémon do deck começa como silhueta e ganha cor conforme as cartas são separadas. `done` vai de 0 a 1. */
export function PickingScene({ sale, cover, done, complete }: PickingSceneProps) {
  const art = cover?.pokemonId ? artworkUrl(cover.pokemonId) : null;
  /** O texto não passa por cima do Pokémon. */
  const beside = art ? "max-w-[calc(100%-9rem)] md:max-w-[calc(100%-15rem)]" : "";
  return (
    <Scene className="flex min-h-44 flex-col justify-end p-5 md:min-h-56 md:p-8">
      {art && (
        <div
          aria-hidden="true"
          style={{ "--done": `${Math.floor(done * 100)}%` } as React.CSSProperties}
          className={`absolute right-2 bottom-2 size-36 md:right-10 md:size-48 ${complete ? styles.complete : ""}`}
        >
          <Image
            src={art}
            alt=""
            fill
            sizes="192px"
            loading="eager"
            className="object-contain opacity-30 brightness-0"
          />
          <Image src={art} alt="" fill sizes="192px" loading="eager" className={`object-contain ${styles.color}`} />
        </div>
      )}
      <h1 className={`relative text-3xl font-semibold tracking-tight break-words md:text-4xl ${beside}`}>
        {sale.deckName}
      </h1>
      <p className={`relative mt-1.5 break-words text-tone ${beside}`}>
        <span className="block">Venda {sale.id}</span>
        {sale.customer && <span className="block">{sale.customer}</span>}
      </p>
    </Scene>
  );
}
