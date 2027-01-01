"use client";

import { createContext, use, useState } from "react";
import type { Card } from "@/modules/catalog/domain/card";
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
