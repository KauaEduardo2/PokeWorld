"use client";

import Image from "next/image";
import { createContext, use, useState } from "react";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Deck } from "@/modules/decks/domain/deck";
import { companions } from "@/modules/example/data";
import { useExample } from "@/modules/example/store";
import { toneStyle } from "@/shared/ui/tone";

type Climate = { deck: Deck; choose: (slug: string) => void };
const ClimateContext = createContext<Climate | null>(null);

export function useClimate() {
  const climate = use(ClimateContext);
  if (!climate) throw new Error("useClimate precisa estar dentro de ClimateProvider.");
  return climate;
}

/** O deck escolhido define as cores de toda a página. */
export function ClimateProvider({ children }: { children: React.ReactNode }) {
  const { findDeck } = useExample();
  const [slug, choose] = useState("dragapult");
  const deck = findDeck(slug);
  if (!deck) throw new Error(`Deck ausente: ${slug}`);
  return (
    <ClimateContext value={{ deck, choose }}>
      <div style={toneStyle(deck.tone)}>{children}</div>
    </ClimateContext>
  );
}

/** Primeira forma da linha evolutiva, no canto do menu. */
export function Companion() {
  const { cardIndex } = useExample();
  const pokemonId = cardIndex.get(useClimate().deck.coverCardId)?.pokemonId;
  if (!pokemonId) return null;
  return (
    <Image
      src={artworkUrl(companions[pokemonId] ?? pokemonId)}
      alt=""
      width={104}
      height={104}
      className="hidden transition-transform duration-300 hover:-translate-y-2 hover:-rotate-3 md:block"
    />
  );
}
