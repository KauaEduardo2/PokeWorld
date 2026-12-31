"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Filtros guardados no endereço: o "voltar" do navegador mantém a busca. */
export function useUrlFilters<Key extends string>(keys: readonly Key[]) {
  const params = useSearchParams();
  const pathname = usePathname();
  const [resetCount, setResetCount] = useState(0);

  const query = params.toString();
  const seen = useRef(query);
  /** Endereços gravados por esta tela que o roteador ainda não devolveu. */
  const written = useRef<string[]>([]);

  // Endereço mudado por fora (menu, "voltar", limpar): o campo de busca precisa recomeçar.
  // Durante a digitação, `query` chega atrasado e o Next chega a regravar um endereço anterior;
  // por isso vale o que foi escrito aqui, e não o endereço do momento.
  useEffect(() => {
    if (query === seen.current) return;
    seen.current = query;
    const position = written.current.lastIndexOf(query);
    if (position >= 0) written.current = written.current.slice(position + 1);
    else setResetCount((count) => count + 1);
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
      written.current.push(next.toString());
      write(next);
    },
    clear() {
      write(new URLSearchParams());
    },
    /** Tira só estes, quando a tela guarda no endereço mais do que filtros. */
    remove(...removed: Key[]) {
      const next = new URLSearchParams(window.location.search);
      for (const key of removed) next.delete(key);
      write(next);
    },
  };
}
