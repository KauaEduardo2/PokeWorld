import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersCalm } from "@/shared/ui/motion";
import { sameSpread, turnFrom } from "../../domain/binder";
import { animateTurn, type TurnMotion } from "./animate-turn";

/** Uma folha no ar. `held`: presa ao dedo, sem decidir ainda se vira. */
export type Turn = { id: number; from: number; to: number; two: boolean; held: boolean };
type State = { page: number; turn: Turn | null };

/** Uma folha presa ao dedo. */
export type HeldLeaf = { id: number; target: number };

type Options = { start: number; last: number; two: boolean; onArrive: (page: number) => void };

/**
 * Página atual e a folha que está virando. A página muda na hora e a folha só a acompanha:
 * outro toque no meio troca a folha, e a próxima virada parte sempre do lugar certo.
 */
export function usePageTurn({ start, last, two, onArrive }: Options) {
  const binder = useRef<HTMLDivElement>(null);
  const motion = useRef<TurnMotion | null>(null);
  const turns = useRef(0);
  const [state, setState] = useState<State>({ page: start, turn: null });
  /** O estoque pode ter encolhido desde a última virada. */
  const page = Math.min(state.page, Math.max(last, 1));
  // Mudou a quantidade de páginas à vista, ou elas acabaram: a folha que estava no ar não serve mais.
  const turn = state.turn?.two === two && Math.max(state.turn.from, state.turn.to) <= last ? state.turn : null;
  // Só escondida, ela voltaria a voar quando a tela voltasse ao tamanho de antes.
  if (state.turn && !turn) setState({ page: state.page, turn: null });
  const { id, from = 0, to = 0 } = turn ?? {};

  useLayoutEffect(() => {
    if (id === undefined || !binder.current) return;
    const land = () => setState((current) => (current.turn?.id === id ? { ...current, turn: null } : current));
    const playing = animateTurn(binder.current, { cover: from === 0 || to === 0, two, forward: to > from }, land);
    motion.current = playing;
    return () => {
      playing.cancel();
      motion.current = null;
    };
  }, [id, from, to, two]);

  // Depois do efeito acima: a folha que não está presa a um dedo segue sozinha.
  const held = turn?.held;
  useLayoutEffect(() => {
    if (id !== undefined && !held) motion.current?.release(page === to);
  }, [id, held, page, to]);

  // Um arrasto em curso valia para o tamanho anterior da tela.
  useEffect(() => {
    turns.current += 1;
  }, [two]);

  function go(target: number) {
    const moves = !prefersCalm() && !sameSpread(page, target, two);
    turns.current += 1;
    setState({ page: target, turn: moves ? { id: turns.current, from: page, to: target, two, held: false } : null });
    if (target > 0) onArrive(target);
  }

  /** Põe a página sem virar nada. */
  function jump(target: number) {
    turns.current += 1;
    setState({ page: target, turn: null });
    if (target > 0) onArrive(target);
  }

  function step(direction: 1 | -1) {
    const target = turnFrom(page, direction, last, two);
    if (target !== null) go(target);
  }

  /** Prende ao dedo a folha daquele lado; `null` quando não há o que virar. */
  function hold(direction: 1 | -1): HeldLeaf | null {
    const target = turnFrom(page, direction, last, two);
    if (target === null) return null;
    turns.current += 1;
    setState({ page, turn: { id: turns.current, from: page, to: target, two, held: true } });
    return { id: turns.current, target };
  }

  // Uma seta ou outro botão pode ter virado a página no meio do arrasto: vale o que veio depois.
  function follow({ id }: HeldLeaf, progress: number) {
    if (id === turns.current) motion.current?.follow(progress);
  }
  function letGo({ id, target }: HeldLeaf, arrive: boolean) {
    if (id !== turns.current) return;
    setState((current) =>
      current.turn?.id === id
        ? { page: arrive ? target : current.page, turn: { ...current.turn, held: false } }
        : current,
    );
    if (arrive) onArrive(target);
  }

  return { binder, page, turn, go, jump, step, hold, follow, letGo };
}
