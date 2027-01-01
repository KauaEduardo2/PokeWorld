/** Sem acentos, caixa ou variações de apóstrofo, para comparar o que pessoas digitam. */
export function normalizeText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** "A, B, C e mais 4": uma lista inteira de cartas não cabe em um aviso. */
export function shortList(names: readonly string[], limit = 4) {
  if (names.length <= limit + 1) return names.join(", ");
  return `${names.slice(0, limit).join(", ")} e mais ${names.length - limit}`;
}

/** Todas as palavras da busca precisam aparecer em algum dos textos. */
export function matchesSearch(search: string, ...texts: (string | null)[]) {
  const target = normalizeText(texts.filter(Boolean).join(" "));
  return normalizeText(search)
    .split(" ")
    .every((word) => target.includes(word));
}

export const copies = (count: number) => (count === 1 ? "1 cópia" : `${count.toLocaleString("pt-BR")} cópias`);

export const countCards = (count: number) => (count === 1 ? "1 carta" : `${count.toLocaleString("pt-BR")} cartas`);

export const countKinds = (count: number) =>
  count === 1 ? "1 diferente" : `${count.toLocaleString("pt-BR")} diferentes`;

export const missingCards = (count: number) => `${count === 1 ? "Falta" : "Faltam"} ${countCards(count)}`;
