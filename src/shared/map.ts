/** Cópia do mapa sem uma chave, para estado do React. */
export const without = <Value>(map: ReadonlyMap<string, Value>, key: string) =>
  new Map([...map].filter(([id]) => id !== key));
