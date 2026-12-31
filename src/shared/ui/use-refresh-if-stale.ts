"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";

const STALE_AFTER_MS = 5_000;

/** O "voltar" do navegador reabre a página como ela estava, sem o que foi gravado depois: busca de novo. `loadedAt` é a hora da leitura. */
export function useRefreshIfStale(loadedAt: number) {
  const router = useRouter();
  const refreshIfStale = useEffectEvent(() => {
    if (Date.now() - loadedAt > STALE_AFTER_MS) router.refresh();
  });
  useEffect(() => refreshIfStale(), []);
}
