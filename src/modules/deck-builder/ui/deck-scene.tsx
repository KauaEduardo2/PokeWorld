import type { Card } from "@/modules/catalog/domain/card";
import { EnergyBurst, EnergyMotes } from "@/modules/catalog/ui/energy-effects";
import { DECK_SIZE } from "@/modules/decks/domain/deck";
import { DeckArt } from "@/modules/decks/ui/deck-art";
import { missingCards } from "@/shared/text";
import { Scene } from "@/shared/ui/scene";
import { Sky, type Cloud } from "@/shared/ui/sky";
import styles from "./deck-builder.module.css";

const clouds: readonly Cloud[] = [
  { top: 12, width: 92, opacity: 0.75, rest: 30, seconds: 38, start: 14 },
  { top: 58, width: 58, opacity: 0.55, rest: 62, seconds: 54, start: 30 },
];

/** O único aviso é o das 60 cartas: quem monta já conhece as outras regras. */
function progress(size: number) {
  const missing = DECK_SIZE - size;
  if (size === 0) return "Escolha a primeira carta";
  if (missing > 0) return missingCards(missing);
  if (missing < 0) return missing === -1 ? "Passou 1 carta" : `Passaram ${-missing} cartas`;
  return "Deck completo";
}

/** `children`: a ação que, no celular, fica na parte de baixo da cena. */
type DeckSceneProps = {
  size: number;
  cover: Card | null;
  party: { id: number; types: readonly string[] } | null;
  children?: React.ReactNode;
};

/** Topo do deck: o Pokémon principal, quantas cartas já tem e quantas faltam ou sobram. */
export function DeckScene({ size, cover, party, children }: DeckSceneProps) {
  return (
    <div className="relative shrink-0">
      <Scene className="h-32 lg:h-46 lg:[@media(max-height:760px)]:h-37">
        <Sky clouds={clouds} className="-z-1" />
        {cover?.energyType && <EnergyMotes key={cover.energyType} types={[cover.energyType]} className="-z-1" />}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-3/5">
          <DeckArt
            cover={cover}
            quality="low"
            cardClass="top-3 right-4 w-16 rotate-8 lg:top-5 lg:right-6 lg:w-24"
            pokemonClass={`right-13 bottom-8 size-22 lg:right-20 lg:bottom-2 lg:size-36 ${styles.pokemon}`}
          />
        </div>
        <div className="absolute top-2.5 left-4 text-tone transition-colors duration-500 lg:top-4 lg:left-5.5">
          <p className="text-4xl leading-none font-semibold tracking-[-0.045em] tabular-nums lg:text-6xl">
            <span key={size} className="inline-block animate-[bump_0.28s]">
              {size}
            </span>
            <span className="text-xl font-medium lg:text-2xl">/{DECK_SIZE}</span>
          </p>
          <p
            className={`mt-0.5 w-max text-sm font-semibold lg:mt-2.5 lg:text-base ${size > DECK_SIZE ? "-ml-1 rounded-full bg-warning-soft px-3 py-1 text-warning-ink" : ""}`}
          >
            {progress(size)}
          </p>
        </div>
        {children}
      </Scene>
      {party && <EnergyBurst key={party.id} types={party.types} />}
    </div>
  );
}
