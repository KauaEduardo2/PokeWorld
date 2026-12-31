"use client";

import { useEffect, useEffectEvent } from "react";

/** Para telas que juntam toques antes de gravar: sair da tela ou da aba não pode perder o último. `unsaved` avisa ao fechar a aba. */
export function useSaveOnLeave(save: () => void, unsaved: boolean) {
  const saveNow = useEffectEvent(save);
  useEffect(() => {
    const leave = () => document.visibilityState === "hidden" && saveNow();
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      saveNow();
    };
  }, []);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
}
