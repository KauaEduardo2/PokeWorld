"use client";

import { useLayoutEffect, useRef } from "react";

const sizes = {
  narrow: "w-[min(470px,calc(100vw-24px))]",
  medium: "w-[min(720px,calc(100vw-24px))]",
  wide: "w-[min(880px,calc(100vw-24px))] [scrollbar-width:none]",
  bare: "w-[min(560px,100vw)] overflow-visible bg-transparent! text-white! shadow-none! backdrop:bg-ink/85!",
  stage:
    "w-[min(1180px,calc(100vw-24px))] overflow-x-hidden scroll-pb-24 [scrollbar-width:none] max-md:m-0 max-md:h-dvh max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:rounded-none",
};

type DialogProps = {
  label: string;
  onClose: () => void;
  /** Só a média tem margem interna. Na estreita, para um aviso curto, e na larga, sem barra de rolagem à vista, o conteúdo vai até a borda. A `bare` não tem papel: o conteúdo flutua sobre a tela escurecida. A `stage` mostra várias cartas grandes e, no celular, ocupa a tela; ao rolar até o foco, deixa livre a barra de botões presa embaixo. */
  size?: keyof typeof sizes;
  children: React.ReactNode;
};

/** O × das janelas em que o conteúdo vai até a borda. Vem antes de tudo: não ocupa altura, para ficar sobre a cena, e continua à mão ao rolar. */
export const DialogClose = ({ onClose }: { onClose: () => void }) => (
  <div className="sticky top-3 z-10 flex h-0 justify-end pr-3 md:top-4 md:pr-4">
    <button
      type="button"
      aria-label="Fechar"
      onClick={onClose}
      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-white shadow-sm"
    >
      <svg
        viewBox="0 0 16 16"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="m3 3 10 10M13 3 3 13" />
      </svg>
    </button>
  </div>
);

/** Janela nativa: prende o foco, fecha com Esc e devolve o foco a quem abriu. */
export function Dialog({ label, onClose, size = "medium", children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  // Efeito de layout: ao fechar, precisa rodar com a janela ainda na página para devolver o foco.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Com Esc repetido, o navegador fecha sem perguntar. Se quem usa a janela não a tirou, ela volta: pode estar salvando.
      onClose={() => {
        if (ref.current && !ref.current.open) ref.current.showModal();
      }}
      // Só o fundo tem o próprio <dialog> como alvo: o conteúdo ocupa toda a área interna.
      // O clique precisa começar e terminar nele: selecionar um texto e soltar fora não fecha a janela.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) onClose();
      }}
      className={`m-auto rounded-[28px] bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/50 ${sizes[size]}`}
    >
      <div className={size === "medium" ? "p-6 md:p-8" : ""}>{children}</div>
    </dialog>
  );
}
