import { useSyncExternalStore } from "react";

const wide = "(min-width: 1000px) and (min-aspect-ratio: 11/10)";
/** Duas páginas lado a lado ou uma. `null` no servidor, que não conhece a tela. */
export const useTwoPages = () =>
  useSyncExternalStore<boolean | null>(
    (change) => {
      const media = window.matchMedia(wide);
      media.addEventListener("change", change);
      return () => media.removeEventListener("change", change);
    },
    () => window.matchMedia(wide).matches,
    () => null,
  );
