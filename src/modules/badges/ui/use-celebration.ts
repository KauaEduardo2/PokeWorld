import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { takeCelebrationAction } from "../server/actions";
import type { Prize } from "../server/badges";
import { onBadges } from "./announce";

/** Sem tocar em nada por este tempo, a pessoa não está no meio de uma sequência, como somar cartas. */
const QUIET_MS = 900;
const CHECK_MS = 250;

/** Página à vista, nenhuma janela aberta e ninguém digitando. */
const isFree = () =>
  document.visibilityState === "visible" && !document.querySelector("dialog[open]") && !document.activeElement?.matches("input:not([type=checkbox]), textarea, select");

/** Sem resposta, silêncio: o que o servidor não entregou aparece na próxima abertura. */
async function takePrize() {
  try {
    const result = await takeCelebrationAction();
    return result.ok && result.value.fresh.length > 0 ? result.value : null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

const join = (a: Prize, b: Prize): Prize => ({ fresh: [...a.fresh, ...b.fresh], owned: [...a.owned, ...b.owned] });

/**
 * O que comemorar agora, e como encerrar. Pergunta ao servidor ao abrir o sistema e a cada insígnia nova.
 * Espera a tela livre duas vezes, antes de perguntar e antes de mostrar: a pessoa pode voltar a digitar enquanto a resposta vem.
 */
export function useCelebration() {
  const router = useRouter();
  /** Falta perguntar ao servidor. */
  const [asking, setAsking] = useState(true);
  /** Já entregue pelo servidor, que não repete: fica aqui até a tela ficar livre. */
  const [next, setNext] = useState<Prize | null>(null);
  const [prize, setPrize] = useState<Prize | null>(null);
  const touchedAt = useRef(0);
  // No formulário não: a janela interromperia o preenchimento.
  const inForm = /\/(nova|editar)$/.test(usePathname());
  const watching = (asking || next !== null) && prize === null && !inForm;

  useEffect(() => onBadges(() => setAsking(true)), []);

  useEffect(() => {
    const touch = () => void (touchedAt.current = Date.now());
    const events = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    touch();
    events.forEach((name) => window.addEventListener(name, touch, { passive: true }));
    return () => events.forEach((name) => window.removeEventListener(name, touch));
  }, []);

  useEffect(() => {
    if (!watching) return;
    const timer = window.setInterval(async () => {
      if (Date.now() - touchedAt.current < QUIET_MS || !isFree()) return;
      if (asking) {
        // Antes da resposta: uma insígnia ganha enquanto ela vem pede outra pergunta, e as duas viram uma comemoração.
        setAsking(false);
        const taken = await takePrize();
        if (taken) setNext((waiting) => (waiting ? join(waiting, taken) : taken));
        return;
      }
      setPrize(next);
      setNext(null);
      router.refresh(); // o Painel e o estojo, até os guardados para o "voltar", mostram as novas
    }, CHECK_MS);
    return () => window.clearInterval(timer);
  }, [watching, asking, next, router]);

  return { prize, close: () => setPrize(null) };
}
