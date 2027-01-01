"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Filtros guardados no endereço: o "voltar" do navegador mantém a busca. */
export function useUrlFilters<Key extends string>(keys: readonly Key[]) {
  const params = useSearchParams();
  const pathname = usePathname();
  const [resetCount, setResetCount] = useState(0);

  /** O endereço mais recente desta tela. O do roteador chega atrasado ao que foi escrito aqui. */
  const [query, setQuery] = useState(() => params.toString());
  const incoming = params.toString();
  const seen = useRef(incoming);
  /** Endereços gravados por esta tela que o roteador ainda não devolveu. */
  const written = useRef<string[]>([]);

  // Endereço mudado por fora (menu, "voltar"): os filtros e o campo de busca precisam recomeçar.
  // O Next chega a regravar um endereço anterior; por isso o que foi escrito aqui não conta como mudança de fora.
  useEffect(() => {
    if (incoming === seen.current) return;
    seen.current = incoming;
    const position = written.current.lastIndexOf(incoming);
    if (position >= 0) {
      written.current = written.current.slice(position + 1);
      return;
    }
    setQuery(incoming);
    setResetCount((count) => count + 1);
  }, [incoming]);

  const write = (next: URLSearchParams) => {
    const address = next.toString();
    written.current.push(address);
    setQuery(address);
    window.history.replaceState(null, "", address ? `${pathname}?${address}` : pathname);
  };
  /** Limpar muda o texto da busca sem passar pelo campo: ele recomeça junto, antes de a pessoa voltar a digitar. */
  const restart = (next: URLSearchParams) => {
    write(next);
    setResetCount((count) => count + 1);
  };
  const filters = new URLSearchParams(query);

  return {
    values: Object.fromEntries(keys.map((key) => [key, filters.get(key) ?? ""])) as Record<Key, string>,
    active: keys.some((key) => filters.has(key)),
    query,
    /** Muda quando a busca recomeça; use como `key` do campo de busca. */
    resetCount,
    set(key: Key, value: string) {
      const next = new URLSearchParams(window.location.search);
      if (value) next.set(key, value);
      else next.delete(key);
      write(next);
    },
    clear() {
      restart(new URLSearchParams());
    },
    /** Tira só estes, quando a tela guarda no endereço mais do que filtros. */
    remove(...removed: Key[]) {
      const next = new URLSearchParams(window.location.search);
      for (const key of removed) next.delete(key);
      restart(next);
    },
  };
}
