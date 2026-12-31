"use client";

import Image from "next/image";
import { createContext, use, useState } from "react";
import { artworkUrl } from "@/integrations/pokeapi/images";
import type { Card } from "@/modules/catalog/domain/card";
import { companions } from "../domain/companions";
import { useWorkspace } from "@/modules/workspace/store";
import type { BestSeller } from "@/modules/sales/domain/sale";
import { toneOf, toneStyle } from "@/shared/ui/tone";

type Climate = { deck: BestSeller | null; cover: Card | null; choose: (key: string) => void };
const ClimateContext = createContext<Climate | null>(null);

export function useClimate() {
  const climate = use(ClimateContext);
  if (!climate) throw new Error("useClimate precisa estar dentro de ClimateProvider.");
  return climate;
}

/** O deck escolhido entre os mais vendidos do mês define as cores da página. Sem vendas no mês, vale o tom neutro. */
export function ClimateProvider({ children }: { children: React.ReactNode }) {
  const { bestOfMonth, cardIndex } = useWorkspace();
  const [key, choose] = useState<string | null>(null);
  const deck = bestOfMonth.find((option) => option.key === key) ?? bestOfMonth[0] ?? null;
  const cover = cardIndex.get(deck?.coverCardId ?? "") ?? null;
  return (
    <ClimateContext value={{ deck, cover, choose }}>
      <div style={toneStyle(toneOf(cover))}>{children}</div>
    </ClimateContext>
  );
}

/** Primeira forma da linha evolutiva, no canto do menu. */
export function Companion() {
  const pokemonId = useClimate().cover?.pokemonId;
  if (!pokemonId) return null;
  return (
    <Image
      src={artworkUrl(companions[pokemonId] ?? pokemonId)}
      alt=""
      width={104}
      height={104}
      className="hidden transition-transform duration-300 hover:-translate-y-2 hover:-rotate-3 md:tall:block"
    />
  );
}
