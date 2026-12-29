"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Filtros guardados no endereço: o "voltar" do navegador mantém a busca. */
export function useUrlFilters<Key extends string>(keys: readonly Key[]) {
  const params = useSearchParams();
  const pathname = usePathname();
  const [resetCount, setResetCount] = useState(0);

  const query = params.toString();
  const lastTyped = useRef(query);

  // Endereço mudado por fora (menu, "voltar", limpar): o campo de busca precisa recomeçar.
  // Compara com o endereço real porque `query` chega atrasado durante a digitação.
  useEffect(() => {
    const current = new URLSearchParams(window.location.search).toString();
    if (current === lastTyped.current) return;
    lastTyped.current = current;
    setResetCount((count) => count + 1);
  }, [query]);

  const write = (next: URLSearchParams) => {
    window.history.replaceState(null, "", next.size > 0 ? `${pathname}?${next}` : pathname);
  };

  return {
    values: Object.fromEntries(keys.map((key) => [key, params.get(key) ?? ""])) as Record<Key, string>,
    active: keys.some((key) => params.has(key)),
    query,
    /** Muda quando o endereço muda por fora; use como `key` do campo de busca. */
    resetCount,
    set(key: Key, value: string) {
      const next = new URLSearchParams(window.location.search);
      if (value) next.set(key, value);
      else next.delete(key);
      lastTyped.current = next.toString();
      write(next);
    },
    clear() {
      write(new URLSearchParams());
    },
  };
}
