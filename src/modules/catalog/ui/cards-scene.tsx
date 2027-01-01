import Image from "next/image";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { PokeBall } from "@/shared/ui/poke-ball";
import { Scene } from "@/shared/ui/scene";
import type { Card } from "../domain/card";
import { CardImage } from "./card-image";
import styles from "./cards-scene.module.css";

/** A primeira carta fica no meio e à frente; as outras duas, menores, uma de cada lado. */
const places = [
  { slot: "z-10 left-[29%] w-[42%]", card: "rotate-2" },
  { slot: "left-0 w-[34%]", card: "-rotate-8" },
  { slot: "right-0 w-[34%]", card: "rotate-10" },
];

type CardsSceneProps = {
  showcase: readonly Card[];
  /** Cartas das vendas em aberto ainda no custo padrão. */
  pending: number;
  onlyPending: boolean;
  onTogglePending: () => void;
};

/** Topo de Cartas: os Pokémon da lista saem das próprias cartas e mudam com a busca. As cartas daqui só enfeitam. */
export function CardsScene({ showcase, pending, onlyPending, onTogglePending }: CardsSceneProps) {
  return (
    <Scene className="mb-8 flex flex-col gap-5 p-6 md:min-h-68 md:flex-row md:items-center md:justify-between md:p-8">
      <div className="relative max-w-sm">
        <h1 className="text-4xl font-semibold tracking-tight">Cartas</h1>
        <p className="mt-2 text-tone transition-colors duration-500">
          Mude o custo direto na lista. Vale para todas as vendas ainda não entregues.
        </p>
        {pending > 0 && (
          <button
            type="button"
            aria-pressed={onlyPending}
            onClick={onTogglePending}
            className="btn-secondary mt-5 text-left leading-tight"
          >
            {pending === 1 ? "1 carta em aberto no custo padrão" : `${pending} cartas em aberto no custo padrão`}
          </button>
        )}
      </div>
      <div aria-hidden="true" className="relative mx-auto h-44 w-full max-w-72 md:mx-0 md:h-56 md:max-w-88">
        {showcase.length === 0 && <PokeBall className="absolute bottom-4 left-1/2 size-12 -translate-x-1/2" />}
        {showcase.map((card, position) => (
          <div key={card.id} className={`absolute inset-y-0 ${places[position]!.slot}`}>
            <div className={`mx-auto w-[78%] ${places[position]!.card}`}>
              <CardImage card={card} className="shadow-lg" />
            </div>
            {card.pokemonId !== null && (
              <Image
                src={artworkUrl(card.pokemonId)}
                alt=""
                width={320}
                height={320}
                loading="eager"
                className={`absolute bottom-0 -left-[8%] h-[62%] w-full object-contain object-bottom drop-shadow-lg ${styles.pokemon}`}
              />
            )}
          </div>
        ))}
      </div>
    </Scene>
  );
}
