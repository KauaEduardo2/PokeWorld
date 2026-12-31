"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { send } from "@/modules/workspace/store";
import { copiesOf, type Balance, type StockIndex, type StockItem } from "../domain/stock";
import type { StockChange } from "../domain/stock-input";
import { changeStockAction } from "../server/actions";

/** `loadedAt`: hora do servidor antes da leitura; o que foi gravado aqui depois dela ainda não está nos dados. */
export type StockData = { items: StockItem[]; loadedAt: number };

/** Cliques seguidos no "+" viram uma gravação só. */
const GROUP_CLICKS_MS = 400;
const STALE_AFTER_MS = 5_000;
/** Repetir a mesma entrada logo após uma falha é a mesma operação; mais tarde, é outra. */
const RETRY_MS = 120_000;

type Waiting = { delta: number; expected?: number; sending: boolean; timer?: number };

const without = <Value,>(map: ReadonlyMap<string, Value>, key: string) => new Map([...map].filter(([id]) => id !== key));

/** Estoque carregado do servidor, com o que foi gravado aqui por cima, até que uma leitura mais nova chegue. */
export function useSavedStock({ items, loadedAt }: StockData) {
  const router = useRouter();
  const [saved, setSaved] = useState<StockIndex>(new Map());
  const index: StockIndex = useMemo(
    () => new Map([...items.map(({ cardId, ...item }) => [cardId, item] as const), ...[...saved].filter(([, { movedAt }]) => movedAt >= loadedAt)]),
    [items, loadedAt, saved],
  );

  const refreshIfStale = useEffectEvent(() => {
    // O "voltar" do navegador reabre a página como ela estava, sem o que foi gravado depois.
    if (Date.now() - loadedAt > STALE_AFTER_MS) router.refresh();
  });
  useEffect(() => refreshIfStale(), []);

  return {
    index,
    keep: (balances: readonly Balance[], savedAt: number) =>
      setSaved((current) => new Map([...current, ...balances.map(({ cardId, quantity }) => [cardId, { quantity, movedAt: savedAt }] as const)])),
  };
}

/** O estoque gravado, com o que ainda está a caminho do servidor. */
export function useStock(data: StockData) {
  const router = useRouter();
  const { index: saved, keep } = useSavedStock(data);
  /** Mudanças que a tela já mostra e o servidor ainda não confirmou. */
  const [pending, setPending] = useState<ReadonlyMap<string, { delta: number; movedAt: number }>>(new Map());
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());
  /** Sobe a cada gravação, para o histórico aberto se atualizar. */
  const [revision, setRevision] = useState(0);
  const queue = useRef(new Map<string, Waiting>());
  /** Entradas que falharam: podem ter valido sem resposta, então a repetição leva a mesma chave. */
  const failed = useRef(new Map<string, { key: string; at: number }>());

  const index: StockIndex = useMemo(() => {
    const current = new Map(saved);
    for (const [cardId, { delta, movedAt }] of pending) current.set(cardId, { quantity: Math.max(0, copiesOf(current, cardId) + delta), movedAt });
    return current;
  }, [saved, pending]);

  function addPending(cardId: string, delta: number) {
    setPending((current) => {
      const total = (current.get(cardId)?.delta ?? 0) + delta;
      return total === 0 ? without(current, cardId) : new Map(current).set(cardId, { delta: total, movedAt: Date.now() });
    });
  }

  async function submit(change: StockChange) {
    const result = await send(changeStockAction(change));
    if (result.ok) {
      keep(result.value.balances, result.value.savedAt);
      setRevision((current) => current + 1);
      return null;
    }
    // A gravação pode ter valido mesmo sem resposta: só o servidor sabe quanto há.
    router.refresh();
    return result.error;
  }

  /** Uma gravação por carta de cada vez; o que chegar no meio vai na seguinte. */
  async function flush(cardId: string) {
    const waiting = queue.current.get(cardId);
    if (!waiting || waiting.sending) return;
    window.clearTimeout(waiting.timer);
    const { delta, expected } = waiting;
    if (delta === 0) {
      queue.current.delete(cardId);
      if (expected !== undefined) router.refresh();
      return;
    }
    Object.assign(waiting, { delta: 0, expected: undefined, sending: true });
    const error = await submit({ key: crypto.randomUUID(), reason: expected === undefined ? "manual" : "count", moves: [{ cardId, delta }], expected });
    waiting.sending = false;
    if (error === null) {
      addPending(cardId, -delta);
      if (waiting.delta !== 0 || waiting.expected !== undefined) void flush(cardId);
      return;
    }
    // Recusada: desfaz também o que veio depois, que contava com ela.
    window.clearTimeout(waiting.timer);
    queue.current.delete(cardId);
    setPending((current) => without(current, cardId));
    setErrors((current) => new Map(current).set(cardId, error));
  }

  /** Soma ou tira cópias. Aparece na hora e grava logo depois. */
  function change(cardId: string, delta: number, expected?: number) {
    if (delta === 0) {
      // Contou o que a tela já mostrava: confere se outro aparelho não mudou.
      if (expected !== undefined) router.refresh();
      return;
    }
    setErrors((current) => (current.has(cardId) ? without(current, cardId) : current));
    addPending(cardId, delta);
    const waiting = queue.current.get(cardId) ?? { delta: 0, sending: false };
    queue.current.set(cardId, waiting);
    waiting.delta += delta;
    // Um "+" depois da contagem soma sobre ela.
    if (expected !== undefined) waiting.expected = expected;
    else if (waiting.expected !== undefined) waiting.expected += delta;
    window.clearTimeout(waiting.timer);
    waiting.timer = window.setTimeout(() => void flush(cardId), expected === undefined ? GROUP_CLICKS_MS : 0);
  }

  /** Grava várias cartas de uma vez e só então as mostra. Devolve o motivo quando não consegue. */
  async function add(reason: "manual" | "list", cards: readonly { cardId: string; quantity: number }[]) {
    const entry = cards.map(({ cardId, quantity }) => `${quantity} ${cardId}`).toSorted().join();
    const before = failed.current.get(entry);
    const key = before && Date.now() - before.at < RETRY_MS ? before.key : crypto.randomUUID();
    const error = await submit({ key, reason, moves: cards.map(({ cardId, quantity }) => ({ cardId, delta: quantity })) });
    if (error === null) failed.current.delete(entry);
    else failed.current.set(entry, { key, at: Date.now() });
    return error;
  }

  const flushAll = useEffectEvent(() => {
    for (const cardId of queue.current.keys()) void flush(cardId);
  });
  useEffect(() => {
    // Sair da tela ou da aba não pode perder o último clique.
    const leave = () => document.visibilityState === "hidden" && flushAll();
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      flushAll();
    };
  }, []);

  const unsaved = pending.size > 0;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  return {
    index,
    errors,
    revision,
    quantityOf: (cardId: string) => copiesOf(index, cardId),
    change,
    add,
  };
}
export type Stock = ReturnType<typeof useStock>;
