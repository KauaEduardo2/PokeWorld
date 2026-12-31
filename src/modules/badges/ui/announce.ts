const listeners = new Set<() => void>();

/** Avisa que o servidor gravou uma insígnia nova. Quais são, e se esta tela comemora, é o servidor que diz. */
export const announceBadges = () => listeners.forEach((listener) => listener());

export function onBadges(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
