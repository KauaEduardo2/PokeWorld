"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "./dialog";

/**
 * Pede confirmação antes de sair por um link ou fechar a página com algo digitado.
 * Botão que sai da página, como o de encerrar a sessão, participa com `data-leaves-page`.
 * O "voltar" do navegador não passa por aqui: o Next não oferece como segurá-lo.
 */
export function UnsavedGuard({ active }: { active: boolean }) {
  const router = useRouter();
  const [destination, setDestination] = useState<string | HTMLButtonElement | null>(null);
  /** A pessoa já confirmou: o navegador não precisa perguntar de novo. */
  const confirmed = useRef(false);

  useEffect(() => {
    if (!active) return;

    function holdClick(event: MouseEvent) {
      if (!event.isTrusted) return; // clique repetido por este componente, depois da confirmação
      confirmed.current = false;
      const button =
        event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button[data-leaves-page]") : null;
      if (button) {
        event.preventDefault();
        event.stopPropagation();
        setDestination(button);
        return;
      }
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !link ||
        link.target === "_blank" ||
        link.origin !== window.location.origin ||
        link.pathname === window.location.pathname
      )
        return;
      event.preventDefault(); // o Link do Next desiste de navegar quando o clique já foi impedido
      setDestination(link.pathname + link.search + link.hash);
    }
    const holdPage = (event: BeforeUnloadEvent) => {
      if (!confirmed.current) event.preventDefault();
    };

    // Na captura, para agir antes do Link.
    window.addEventListener("click", holdClick, true);
    window.addEventListener("beforeunload", holdPage);
    return () => {
      window.removeEventListener("click", holdClick, true);
      window.removeEventListener("beforeunload", holdPage);
    };
  }, [active]);

  if (destination === null) return null;
  return (
    <Dialog label="Sair sem salvar" onClose={() => setDestination(null)}>
      <h2 className="text-2xl font-semibold tracking-tight">Sair sem salvar?</h2>
      <p className="mt-2 text-ink-soft">O que você digitou nesta tela será perdido.</p>
      <div className="mt-7 flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={() => setDestination(null)}>
          Continuar editando
        </button>
        <button
          type="button"
          className="btn-secondary text-danger"
          onClick={() => {
            setDestination(null);
            if (typeof destination === "string") return router.push(destination);
            confirmed.current = true;
            destination.click();
          }}
        >
          Sair sem salvar
        </button>
      </div>
    </Dialog>
  );
}
