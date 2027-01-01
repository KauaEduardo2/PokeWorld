import Image from "next/image";
import { useState } from "react";
import { setLogoUrls } from "@/integrations/card-images";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { printName, showcaseOf } from "@/modules/catalog/domain/card";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { EnergySymbol } from "@/modules/catalog/ui/energy-symbol";
import { formatMonth } from "@/shared/date";
import { copies as copiesText, countCards, countKinds } from "@/shared/text";
import { Logo } from "@/shared/ui/logo";
import {
  COVER,
  INSIDE,
  POCKETS,
  type Binder,
  type BinderPage,
  type BinderSection,
  type OwnedCard,
} from "../../domain/binder";
import styles from "./binder.module.css";

/** Mega Lucario, no espaço que sobra embaixo do índice. */
const GUEST = 10059;

/** "190 cartas, 49 diferentes". */
export const amountOf = (total: number, kinds: number) =>
  total > 1 ? `${countCards(total)}, ${countKinds(kinds)}` : countCards(total);
const copiesIn = (cards: readonly OwnedCard[]) => cards.reduce((sum, { copies }) => sum + copies, 0);

type FaceProps = {
  binder: Binder;
  /** Página, capa, verso da capa ou contracapa. */
  face: number;
  side: "left" | "right";
  releases: Readonly<Record<string, string>>;
  /** A carta que saiu do bolso e está ampliada. */
  outId?: string;
  onOpen?: (owned: OwnedCard, from: HTMLElement) => void;
  onGo?: (page: number) => void;
};

/** Um lado do fichário aberto. */
export function Face({ binder, face, side, releases, outId, onOpen, onGo }: FaceProps) {
  const { only, sections, pages } = binder;
  if (face === COVER)
    return <Cover section={only} total={sections.reduce((sum, { cards }) => sum + copiesIn(cards), 0)} />;
  if (face === INSIDE)
    return only ? (
      <Opening section={only} released={releases[only.name]} />
    ) : (
      <Contents sections={sections} onGo={onGo} />
    );
  const page = pages[face - 1];
  if (!page && face > 1) return <div className={styles.end} />;
  return <Sheet page={page} number={face} side={side} outId={outId} onOpen={onOpen} />;
}

function Sheet({
  page,
  number,
  side,
  outId,
  onOpen,
}: { page: BinderPage | undefined; number: number } & Pick<FaceProps, "side" | "outId" | "onOpen">) {
  return (
    <div className={styles.page} data-side={side}>
      <div className={styles.heading} data-first={page?.first}>
        {page && <h2 className="truncate font-semibold">{page.section.name}</h2>}
        {page?.first && (
          <span className={`${styles.quiet} ml-auto tabular-nums`}>
            {page.section.cards.length === 1 ? countCards(1) : countKinds(page.section.cards.length)}
          </span>
        )}
      </div>
      <ul className={styles.pockets} aria-label={`Página ${number}`}>
        {Array.from({ length: POCKETS }, (_, place) => {
          const owned = page?.cards[place];
          if (!owned) return <li key={place} aria-hidden="true" className={styles.pocket} />;
          const { card, copies } = owned;
          return (
            <li key={card.id} className={styles.pocket}>
              <button
                type="button"
                className={styles.card}
                aria-label={`${printName(card)}, ${copiesText(copies)}`}
                onClick={(event) => onOpen?.(owned, event.currentTarget)}
              >
                <span className={styles.picture} style={outId === card.id ? { visibility: "hidden" } : undefined}>
                  <CardImage card={card} eager />
                </span>
              </button>
              {copies > 1 && (
                <span aria-hidden="true" className={`${styles.copies} tabular-nums`}>
                  ×{copies}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p aria-hidden="true" className={`${styles.number} ${styles.quiet} tabular-nums`}>
        {number}
      </p>
    </div>
  );
}

function Cover({ section, total }: { section: BinderSection | null; total: number }) {
  return (
    <div className={styles.cover}>
      <svg aria-hidden="true" className={styles.hills} viewBox="0 0 300 140" preserveAspectRatio="none">
        <path d="M0 70C60 20 110 50 160 60S250 20 300 50V140H0z" />
        <path d="M0 105C70 70 130 90 190 96S270 74 300 84V140H0z" />
      </svg>
      <div className={styles.title}>
        {section ? <SectionMark section={section} /> : <Logo className={styles.brand} />}
      </div>
      <p className={`${styles.total} font-semibold tabular-nums`}>
        {countCards(section ? copiesIn(section.cards) : total)}
      </p>
    </div>
  );
}

/** Verso da capa com o fichário inteiro: o índice. */
function Contents({ sections, onGo }: { sections: readonly BinderSection[]; onGo?: (page: number) => void }) {
  return (
    <div className={styles.inside}>
      {sections.length > 0 && (
        <>
          <h2 className="mb-2 text-xl font-semibold">Índice</h2>
          <ol className={styles.index}>
            {sections.map(({ name, page }) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => onGo?.(page)}
                  className="flex min-h-8 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2 text-left text-[15px] hover:bg-white/10"
                >
                  {name}
                  <span className={`${styles.quiet} tabular-nums`}>
                    <span className="sr-only">página </span>
                    {page}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div aria-hidden="true" className={styles.guest}>
            <Image src={artworkUrl(GUEST)} alt="" width={320} height={320} loading="eager" className="drop-shadow-lg" />
          </div>
        </>
      )}
    </div>
  );
}

/** Verso da capa com uma expansão ou um tipo só: a marca dele. */
function Opening({ section, released }: { section: BinderSection; released: string | undefined }) {
  return (
    <div className={styles.inside}>
      <div className={styles.opening}>
        <SectionMark section={section} star />
        <p className={`${styles.quiet} tabular-nums`}>
          {amountOf(copiesIn(section.cards), section.cards.length)}
          {section.mark?.kind === "set" && released && (
            <>
              <br />
              Lançada em {formatMonth(released)}
            </>
          )}
        </p>
      </div>
    </div>
  );
}

/** Endereços que já falharam: não vale pedir de novo a cada virada. */
const missingLogos = new Set<string>();

/** A logo da expansão ou o símbolo do tipo. Sem eles, o nome e, se couber, o Pokémon mais caro dela. */
function SectionMark({ section: { name, mark, cards }, star = false }: { section: BinderSection; star?: boolean }) {
  const [, retry] = useState(0);
  const image = cards.map(({ card }) => card.image && setLogoUrls(card.image)).find((urls) => urls && urls.length > 0);
  const logo = mark?.kind === "set" && image ? image.find((url) => !missingLogos.has(url)) : undefined;
  if (logo) {
    return (
      <Image
        key={logo}
        src={logo}
        alt={name}
        width={480}
        height={200}
        loading="eager"
        className={`${styles.logo} drop-shadow-lg`}
        onError={() => {
          missingLogos.add(logo);
          retry((count) => count + 1);
        }}
      />
    );
  }
  const pokemon = star && mark?.kind !== "energy" ? showcaseOf(cards.map(({ card }) => card))[0]?.pokemonId : undefined;
  return (
    <>
      {mark?.kind === "energy" && <EnergySymbol type={mark.type} size={150} className="shadow-lg" />}
      {pokemon && (
        <Image
          src={artworkUrl(pokemon)}
          alt=""
          width={320}
          height={320}
          loading="eager"
          className={`${styles.star} drop-shadow-lg`}
        />
      )}
      <span className="leading-tight font-semibold tracking-tight text-balance">{name}</span>
    </>
  );
}
