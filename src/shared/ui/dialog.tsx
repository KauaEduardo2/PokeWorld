"use client";

import { useLayoutEffect, useRef } from "react";

/** Janela nativa: prende o foco, fecha com Esc e devolve o foco a quem abriu. */
export function Dialog({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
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
      // Só o fundo tem o próprio <dialog> como alvo: o conteúdo ocupa toda a área interna.
      // O clique precisa começar e terminar nele: selecionar um texto e soltar fora não fecha a janela.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(720px,calc(100vw-24px))] rounded-[28px] bg-paper p-0 text-ink shadow-2xl backdrop:bg-ink/50"
    >
      <div className="p-6 md:p-8">{children}</div>
    </dialog>
  );
}
