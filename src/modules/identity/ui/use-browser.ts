import { useSyncExternalStore } from "react";
import { timeOfDay, type TimeOfDay } from "../domain/time-of-day";

const never = () => () => {};

/** O servidor não sabe a hora de quem abre: desenha a manhã, e o navegador troca logo depois, sem divergência. */
export const useTimeOfDay = () =>
  useSyncExternalStore<TimeOfDay>(
    never,
    () => timeOfDay(new Date().getHours()),
    () => "morning",
  );

function onVisibility(change: () => void) {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
}

export const useTabHidden = () =>
  useSyncExternalStore(
    onVisibility,
    () => document.hidden,
    () => false,
  );

function onViewport(change: () => void) {
  window.visualViewport?.addEventListener("resize", change);
  return () => window.visualViewport?.removeEventListener("resize", change);
}

/** Altura que o teclado do celular cobre, em pixels. O zoom com os dedos é descontado; barra de endereço não conta. */
function coveredHeight() {
  const view = window.visualViewport;
  if (!view) return 0;
  const covered = Math.round(window.innerHeight - view.height * view.scale);
  return covered > window.innerHeight * 0.25 ? covered : 0;
}

export const useKeyboardHeight = () => useSyncExternalStore(onViewport, coveredHeight, () => 0);
