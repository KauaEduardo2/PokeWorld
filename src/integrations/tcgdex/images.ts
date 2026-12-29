/** Endereço da imagem de uma carta. Ex.: "sv06-130" fica em /sv/sv06/130. */
export function cardImageUrl(cardId: string, quality: "low" | "high" = "low") {
  const match = /^(([a-z]+)[\d.]+[a-z]?)-(\w+)$/.exec(cardId);
  if (!match) throw new Error(`Identificador de carta desconhecido: ${cardId}`);
  const [, set, series, number] = match;
  return `https://assets.tcgdex.net/pt/${series}/${set}/${number}/${quality}.webp`;
}
