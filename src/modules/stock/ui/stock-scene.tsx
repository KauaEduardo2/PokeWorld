import Image from "next/image";
import Link from "next/link";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Card } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { countKinds } from "@/shared/text";
import { PokeBall } from "@/shared/ui/poke-ball";
import { Scene } from "@/shared/ui/scene";
import type { StockTotals } from "../domain/stock";
import styles from "./stock-scene.module.css";

/** Lugar de cada carta no leque, da mais recente, no meio, para as das pontas. */
const places = [
  { shift: 0, tilt: 1, layer: 3 },
  { shift: 46, tilt: 5, layer: 2 },
  { shift: -46, tilt: -5, layer: 2 },
  { shift: 82, tilt: 9, layer: 1 },
  { shift: -82, tilt: -9, layer: 1 },
];

type StockSceneProps = {
  totals: StockTotals;
  /** As últimas cartas mexidas. */
  box: readonly Card[];
  star: Card | undefined;
  /** Ao adicionar, o topo encolhe para o campo ficar à vista. */
  compact: boolean;
  onOpenHistory: () => void;
};

/** Topo do Estoque: a caixa onde as cartas ficam, com as últimas mexidas para fora. A caixa só enfeita. */
export function StockScene({ totals, box, star, compact, onOpenHistory }: StockSceneProps) {
  return (
    <Scene
      className={`flex justify-between gap-x-5 ${compact ? "items-end px-5 pt-4 md:px-8" : "flex-col px-6 pt-6 md:min-h-72 md:flex-row md:items-end md:px-8"}`}
    >
      <div className={`relative self-start ${compact ? "pb-4" : "md:self-center md:pb-4"}`}>
        <h1 className={`font-semibold tracking-tight ${compact ? "text-2xl" : "text-4xl"}`}>Estoque</h1>
        <p className={`font-semibold tabular-nums ${compact ? "mt-1" : "mt-4"}`}>
          <span className={`leading-none tracking-tight ${compact ? "text-4xl" : "text-6xl"}`}>
            {totals.copies.toLocaleString("pt-BR")}
          </span>{" "}
          <span className={compact ? "" : "ml-1 text-xl"}>{totals.copies === 1 ? "carta" : "cartas"}</span>
        </p>
        <p className="mt-1 text-tone tabular-nums transition-colors duration-500">{countKinds(totals.kinds)}</p>
        {!compact && (
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link href="/estoque/fichario" className="btn-primary">
              Ver fichário
            </Link>
            <button type="button" onClick={onOpenHistory} className="btn-secondary">
              Entradas e saídas
            </button>
          </div>
        )}
      </div>
      <div
        aria-hidden="true"
        className={`${styles.box} ${compact ? styles.compact : "mx-auto -mt-6 md:mx-0 md:mt-0"} md:mr-4 md:mb-4`}
      >
        <div className={styles.back} />
        {box.map((card, position) => {
          const { shift, tilt, layer } = places[position]!;
          return (
            <div
              key={card.id}
              className={styles.card}
              style={{ "--shift": shift, "--tilt": `${tilt}deg`, "--layer": layer } as React.CSSProperties}
            >
              <CardImage card={card} className="shadow-lg" />
            </div>
          );
        })}
        <div className={styles.front}>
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
