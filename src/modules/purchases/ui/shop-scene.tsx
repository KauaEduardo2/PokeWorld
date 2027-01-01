import Image from "next/image";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Card } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { formatCents } from "@/shared/money";
import { PokeBall } from "@/shared/ui/poke-ball";
import { Scene } from "@/shared/ui/scene";
import styles from "./shop-scene.module.css";

const STRIPES = 10;
const WIDTH = 34;

type ShopSceneProps = {
  totals: { copies: number; estimatedCents: number };
  /** As cartas mais caras da lista, da mais cara para a mais barata. */
  shelf: readonly Card[];
  star: Card | undefined;
  marked: ReadonlySet<string>;
  /** Os números são só do que os filtros deixaram na lista. */
  filtered: boolean;
  children: React.ReactNode;
};

/** Topo da lista de compras: a lojinha com as cartas mais caras que faltam. A loja só enfeita. */
export function ShopScene({
  totals: { copies, estimatedCents },
  shelf,
  star,
  marked,
  filtered,
  children,
}: ShopSceneProps) {
  return (
    <Scene className="flex flex-col justify-between gap-x-5 px-6 pt-6 md:min-h-72 md:flex-row md:items-end md:px-8">
      <div className="relative self-start md:self-center md:pb-4">
        <h1 className="text-4xl font-semibold tracking-tight">Lista de compras</h1>
        <p className="mt-4 font-semibold tabular-nums">
          <span className="text-6xl leading-none tracking-tight">{copies.toLocaleString("pt-BR")}</span>{" "}
          <span className="ml-1 text-xl">{copies === 1 ? "carta para comprar" : "cartas para comprar"}</span>
        </p>
        <p className="mt-1 text-tone tabular-nums transition-colors duration-500">
          {copies === 0
            ? filtered
              ? "Com os filtros escolhidos"
              : "Nada a pagar"
            : `${filtered ? "Com os filtros escolhidos, cerca" : "Cerca"} de ${formatCents(estimatedCents)}, pelo custo de cada carta`}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">{children}</div>
      </div>
      <div aria-hidden="true" className={`${styles.shop} mx-auto mt-5 md:mx-0 md:mt-0 md:mb-4`}>
        <div className={styles.wall} />
        <svg className={styles.awning} viewBox={`0 0 ${STRIPES * WIDTH} 58`} preserveAspectRatio="none">
          {Array.from({ length: STRIPES }, (_, stripe) => (
            <path
              key={stripe}
              d={`M${stripe * WIDTH} 0h${WIDTH}v42a${WIDTH / 2} 14 0 0 1-${WIDTH} 0z`}
              className={`transition-[fill] duration-500 ${stripe % 2 === 0 ? "fill-tone" : "fill-white"}`}
            />
          ))}
        </svg>
        <div className={styles.shelf}>
          {shelf.toReversed().map((card) => (
            <div key={card.id} className={`${styles.slot} ${marked.has(card.id) ? styles.taken : ""}`}>
              <CardImage card={card} className="shadow-md" />
              <span className={styles.price}>{formatCents(card.costCents)}</span>
            </div>
          ))}
        </div>
        <div className={styles.counter}>
          <PokeBall className={styles.ball} />
        </div>
        {star && (
          <Image
            key={star.pokemonId}
            src={artworkUrl(star.pokemonId!)}
            alt=""
            width={320}
            height={320}
            loading="eager"
            className={`${styles.pokemon} drop-shadow-lg`}
          />
        )}
      </div>
    </Scene>
  );
}
