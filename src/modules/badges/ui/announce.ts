const listeners = new Set<() => void>();

/** Avisa que o servidor gravou uma insígnia ou evolução nova. Quais são, e se esta tela comemora, é o servidor que diz. */
export const announceEarned = () => listeners.forEach((listener) => listener());

export function onEarned(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
