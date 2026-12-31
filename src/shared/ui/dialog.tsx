"use client";

import { useLayoutEffect, useRef } from "react";

const sizes = {
  narrow: "w-[min(470px,calc(100vw-24px))]",
  medium: "w-[min(720px,calc(100vw-24px))]",
  wide: "w-[min(880px,calc(100vw-24px))] [scrollbar-width:none]",
};

type DialogProps = {
  label: string;
  onClose: () => void;
  /** Só a média tem margem interna. Na estreita, para um aviso curto, e na larga, sem barra de rolagem à vista, o conteúdo vai até a borda. */
  size?: keyof typeof sizes;
  children: React.ReactNode;
};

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
