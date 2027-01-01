"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { printName } from "@/modules/catalog/domain/card";
import { emptyList } from "@/modules/decks/domain/deck";
import { teamOf } from "@/modules/decks/domain/team";
import { ListImport } from "@/modules/decks/ui/list-import";
import { useWorkspace } from "@/modules/workspace/store";
import { shortList } from "@/shared/text";
import { pageClass } from "@/shared/ui/page";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { MAX_WISHLIST_CARDS, wishlistCards, withoutCommon, type WishlistCard } from "../domain/wishlist";
import { WishlistImage } from "./wishlist-image";
import { WishlistScene } from "./wishlist-scene";

/** Transforma uma lista curta em uma imagem para enviar a alguém. Nada é gravado, e a imagem só é montada quando a pessoa pede. */
export function WishlistView() {
  const { cardIndex, today } = useWorkspace();
  const [list, setList] = useState(emptyList);
  const [useCommon, setUseCommon] = useState(false);
  /** As cartas da última imagem pedida. */
  const [generated, setGenerated] = useState<WishlistCard[] | null>(null);
  // A imagem fica no endereço: o "voltar" do navegador e o menu retornam à lista, ainda preenchida.
  const imageOpen = useSearchParams().has("imagem");

  if (imageOpen && generated)
    return (
      <WishlistImage
        title="Imagem da wishlist"
        description="Cartas da wishlist"
        cards={generated}
        fileName={`wishlist-${today}.png`}
        onBack={() => window.history.back()}
      />
    );

  // O catálogo pode ser recarregado com a página aberta e já não ter uma carta da lista: ela volta a ser pendente.
  const known = list.cards.filter(({ cardId }) => cardIndex.has(cardId));
  const cards = wishlistCards(known, cardIndex, useCommon);
  const team = teamOf(cards);
  const unchanged = useCommon ? withoutCommon(cards) : [];
  const pending = list.pendingLines.length + list.cards.length - known.length;
  const blocked =
    pending > 0
      ? `Defina ${pending === 1 ? "a linha pendente" : `as ${pending} linhas pendentes`} para gerar a imagem.`
      : cards.length > MAX_WISHLIST_CARDS
        ? `A imagem comporta até ${MAX_WISHLIST_CARDS} cartas diferentes, e a lista tem ${cards.length}.`
        : null;

  function generate() {
    setGenerated(cards);
    window.history.pushState(null, "", "?imagem");
  }

  return (
    <section className={pageClass} style={toneStyle(toneOf(team[0]))}>
      <WishlistScene pokemonIds={team.map((card) => card.pokemonId!)} />
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <ListImport list={list} onChange={setList} loose />
        {/* A margem é a altura do rótulo: alinha o botão ao topo da caixa da lista. */}
        <div className="space-y-5 lg:mt-7.5 lg:sticky lg:top-6 lg:self-start">
          <div>
            <button
              type="button"
              aria-pressed={useCommon}
              onClick={() => setUseCommon(!useCommon)}
              className="btn-secondary gap-2"
            >
              {useCommon && <span aria-hidden="true">✓</span>}
              Usar versões comuns
            </button>
            <p className="mt-2 text-sm text-ink-soft">
              Troca full arts e promocionais pela carta comum. O que ela faz no jogo é o mesmo.
            </p>
            <div role="status">
              {unchanged.length > 0 && (
                <p className="panel-warning mt-5">
                  Sem versão comum no catálogo, {unchanged.length === 1 ? "fica como está" : "ficam como estão"}:{" "}
                  {shortList(unchanged.map(printName))}.
                </p>
              )}
              {blocked && <p className="panel-warning mt-5">{blocked}</p>}
            </div>
          </div>
          {/* Ao voltar da imagem, o foco retorna a quem a abriu. */}
          <button
            autoFocus={generated !== null}
            type="button"
            onClick={generate}
            disabled={cards.length === 0 || blocked !== null}
            className="btn-primary w-full disabled:cursor-not-allowed"
          >
            Gerar imagem
          </button>
        </div>
      </div>
    </section>
  );
}
