"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { send } from "@/modules/workspace/store";
import { without } from "@/shared/map";
import { useSaveOnLeave } from "@/shared/ui/use-save-on-leave";
import { picksOfSale, type SalePick } from "../domain/picking";
import { setPickAction } from "../server/actions";

/** Toques seguidos na mesma carta viram uma gravação só. */
const GROUP_TAPS_MS = 300;

/** `from`: o que o servidor confirmou. `target`: o que a tela mostra. */
type Waiting = { from: number; target: number; timer?: number; saving?: Promise<boolean> };

/** O que já foi separado para uma venda, com os toques que ainda estão a caminho do servidor. */
export function usePicks(saleId: number, loaded: readonly SalePick[], loadedAt: number) {
  const router = useRouter();
  /** Gravado aqui: vale por cima do que foi carregado até que uma leitura mais nova chegue. */
  const [saved, setSaved] = useState<ReadonlyMap<string, { quantity: number; savedAt: number }>>(new Map());
  const [pending, setPending] = useState<ReadonlyMap<string, number>>(new Map());
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());
  const queue = useRef(new Map<string, Waiting>());
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => void (left.current = true);
  }, []);

  const own = useMemo(() => {
    const current = new Map(picksOfSale(loaded, saleId));
    for (const [cardId, { quantity, savedAt }] of saved) if (savedAt >= loadedAt) current.set(cardId, quantity);
    for (const [cardId, quantity] of pending) current.set(cardId, quantity);
    return current;
  }, [loaded, saleId, saved, loadedAt, pending]);
  const picks = useMemo(
    () => [
      ...loaded.filter((pick) => pick.saleId !== saleId),
      ...[...own].map(([cardId, quantity]): SalePick => ({ saleId, cardId, quantity })),
    ],
    [loaded, saleId, own],
  );

  /** Grava até alcançar o que a tela mostra: o que chegar no meio vai em seguida. Recusado, volta ao número do servidor. */
  async function save(cardId: string, waiting: Waiting): Promise<boolean> {
    let error: string | null = null;
    while (error === null && waiting.target !== waiting.from) {
      const to = waiting.target;
      const result = await send(setPickAction({ saleId, cardId, from: waiting.from, to }));
      if (!result.ok) {
        error = `Não salvou. ${result.error}`;
        // A gravação pode ter valido sem resposta, ou a venda pode ter mudado: só o servidor sabe.
        router.refresh();
        break;
      }
      const { quantity, savedAt } = result.value;
      setSaved((current) => new Map(current).set(cardId, { quantity, savedAt }));
      if (quantity !== to)
        error = `Mudou em outra aba ou aparelho: ${quantity === 1 ? "há 1 separada" : `há ${quantity} separadas`}.`;
      waiting.from = quantity;
    }
    queue.current.delete(cardId);
    setPending((current) => without(current, cardId));
    if (error !== null) setErrors((current) => new Map(current).set(cardId, error));
    // Saiu da tela com o toque a caminho: a página que abriu foi lida antes desta gravação.
    if (left.current && queue.current.size === 0) router.refresh();
    return error === null;
  }

  function flush(cardId: string) {
    const waiting = queue.current.get(cardId);
    if (!waiting) return Promise.resolve(true);
    window.clearTimeout(waiting.timer);
    return (waiting.saving ??= save(cardId, waiting));
  }

  /** Grava já o que falta e diz se tudo valeu: concluir antes disso compararia com um número antigo. */
  const settle = async () => (await Promise.all([...queue.current.keys()].map(flush))).every(Boolean);

  /** Soma até `most` ou tira cópias. O que já passa de `most`, porque a lista mudou, só sai se for tirado. Aparece na hora e grava logo depois. Devolve quantas ficam. */
  function change(cardId: string, delta: number, most: number) {
    const shown = own.get(cardId) ?? 0;
    const waiting = queue.current.get(cardId) ?? { from: shown, target: shown };
    const target = Math.max(0, Math.min(waiting.target + delta, Math.max(waiting.target, most)));
    if (target === waiting.target) return target;
    waiting.target = target;
    queue.current.set(cardId, waiting);
    setErrors((current) => (current.has(cardId) ? without(current, cardId) : current));
    setPending((current) => new Map(current).set(cardId, target));
    if (!waiting.saving) {
      window.clearTimeout(waiting.timer);
      waiting.timer = window.setTimeout(() => void flush(cardId), GROUP_TAPS_MS);
    }
    return target;
  }

  useSaveOnLeave(() => void settle(), pending.size > 0);

  return { own, picks, errors, change, settle };
}
