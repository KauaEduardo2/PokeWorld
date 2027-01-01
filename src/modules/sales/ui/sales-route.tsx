import Image from "next/image";
import Link from "next/link";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { CardIndex } from "@/modules/catalog/domain/card";
import { PokeBall } from "@/shared/ui/poke-ball";
import { Scene } from "@/shared/ui/scene";
import { progress, statusLabels, type Sale, type SaleStatus } from "../domain/sale";
import styles from "./sales-route.module.css";

/** Um lugar por Pokémon da parada. O mais recente fica à frente; os outros, menores, só aparecem se couberem. */
const places = [
  "z-10 size-16 lg:size-28",
  "-ml-3 hidden size-20 @min-[180px]:block",
  "-ml-3 hidden size-20 @min-[260px]:block",
];

type RouteProps = { sales: readonly Sale[]; cardIndex: CardIndex; status: string; onChoose: (status: string) => void };

/**
 * Topo de Vendas: a rota das encomendas. Cada etapa é uma parada com os Pokémon dos decks que estão nela,
 * e clicar na parada filtra a lista. No orçamento o Pokémon ainda é só a silhueta; entregue, ele vai para a Poké Bola.
 */
export function SalesRoute({ sales, cardIndex, status, onChoose }: RouteProps) {
  return (
    <Scene className="mb-8 flex flex-col gap-6 p-4 md:p-8">
      <div className="relative flex flex-wrap items-center justify-between gap-4 px-2 pt-2 md:p-0">
        <h1 className="text-4xl font-semibold tracking-tight">Vendas</h1>
        <Link href="/vendas/nova" className="btn-primary">
          Nova venda
        </Link>
      </div>
      <div role="group" aria-label="Andamento das encomendas" className="relative grid grid-cols-4 gap-x-1.5">
        {/* O caminho passa pelo meio das plataformas. */}
        <span
          aria-hidden="true"
          className="absolute top-15 right-[12.5%] left-[12.5%] border-t-3 border-dashed border-white lg:top-27"
        />
        {progress.map((stop, place) => {
          const here = sales.filter((sale) => sale.status === stop);
          const pressed = status === stop;
          return (
            <button
              key={stop}
              type="button"
              aria-pressed={pressed}
              onClick={() => onChoose(pressed ? "" : stop)}
              className={`group @container relative flex min-w-0 cursor-pointer flex-col items-center rounded-2xl pb-1 ${styles.stop}`}
            >
              <span aria-hidden="true" className={`flex h-16 items-end justify-center lg:h-28 ${styles.art}`}>
                <Travellers stop={stop} sales={here} cardIndex={cardIndex} place={place} />
              </span>
              <span
                aria-hidden="true"
                className="-mt-2 h-3.5 w-4/5 max-w-36 rounded-[50%] bg-white transition-colors group-hover:bg-hill group-aria-pressed:bg-tone md:h-5"
              />
              <span className="mt-2 flex w-full flex-col items-center rounded-2xl bg-white/80 px-1 py-1 text-center leading-tight transition-colors group-aria-pressed:bg-ink group-aria-pressed:text-white @min-[10rem]:w-auto @min-[10rem]:flex-row @min-[10rem]:gap-2 @min-[10rem]:px-3.5">
                <span className="flex min-h-8 items-center text-xs font-semibold @min-[10rem]:min-h-0 @min-[10rem]:text-sm">
                  {statusLabels[stop]}
                </span>{" "}
                <span className="text-lg font-semibold tabular-nums">{here.length}</span>
                <span className="sr-only">{here.length === 1 ? " venda" : " vendas"}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Scene>
  );
}

function Travellers({
  stop,
  sales,
  cardIndex,
  place,
}: {
  stop: SaleStatus;
  sales: readonly Sale[];
  cardIndex: CardIndex;
  place: number;
}) {
  if (sales.length === 0) return null;
  if (stop === "delivered") return <PokeBall className={`mb-1 size-10 lg:size-16 ${styles.traveller}`} />;
  const ids = [...new Set(sales.flatMap((sale) => cardIndex.get(sale.coverCardId ?? "")?.pokemonId ?? []))].slice(
    0,
    places.length,
  );
  if (ids.length === 0) return <PokeBall className="mb-1 size-7 md:size-10" />;
  // No orçamento é só a silhueta, mais apagada em quem está atrás.
  const shade = (position: number) =>
    stop !== "quote" ? "drop-shadow-lg" : position === 0 ? "brightness-0 opacity-50" : "brightness-0 opacity-25";
  return ids.map((id, position) => (
    <Image
      key={id}
      src={artworkUrl(id)}
      alt=""
      width={224}
      height={224}
      loading="eager"
      className={`object-contain object-bottom ${places[position]} ${shade(position)} ${styles.traveller}`}
      style={{ animationDelay: `${place * 90 + position * 60}ms` }}
    />
  ));
}
