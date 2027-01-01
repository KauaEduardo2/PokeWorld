import { useEffect, useEffectEvent } from "react";
import { prefersCalm } from "@/shared/ui/motion";

/** A capa fica à vista este tempo, e um pouco mais se a logo ainda não chegou. */
const COVER_MS = 650;
const LOGO_WAIT_MS = 1000;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** Espera a logo da capa. Sem a versão em português, a imagem é trocada pela em inglês ou pelo nome, que não tem o que esperar. */
async function logoReady(cover: HTMLElement | null) {
  for (const limit = Date.now() + LOGO_WAIT_MS; Date.now() < limit; await wait(50)) {
    const logo = cover?.querySelector("img");
    if (!logo || (logo.complete && logo.naturalWidth > 0)) return;
  }
}

/** Abre a capa sozinha, quando a logo já pode ser vista. Outra escolha antes disso (`shown`) recomeça a espera. */
export function useCoverOpening(
  binder: React.RefObject<HTMLElement | null>,
  { closed, shown, onOpen }: { closed: boolean; shown: string; onOpen: () => void },
) {
  const open = useEffectEvent(onOpen);
  useEffect(() => {
    if (!closed) return;
    let left = false;
    const ready = prefersCalm() ? Promise.resolve() : Promise.all([wait(COVER_MS), logoReady(binder.current)]);
    void ready.then(() => {
      if (!left) open();
    });
    return () => {
      left = true;
    };
  }, [closed, shown, binder]);
}
