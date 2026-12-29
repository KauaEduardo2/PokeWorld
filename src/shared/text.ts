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

/** Todas as palavras da busca precisam aparecer em algum dos textos. */
export function matchesSearch(search: string, ...texts: (string | null)[]) {
  const target = normalizeText(texts.filter(Boolean).join(" "));
  return normalizeText(search)
    .split(" ")
    .every((word) => target.includes(word));
}
