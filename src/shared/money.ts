const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Todo valor em dinheiro é inteiro, em centavos. */
export function formatCents(cents: number) {
  if (!Number.isInteger(cents)) throw new Error(`Valor em centavos precisa ser inteiro: ${cents}`);
  // Zero negativo sairia como "-R$ 0,00".
  return brl.format(cents === 0 ? 0 : cents / 100);
}

export const MAX_CENTS = 99_999_999; // R$ 999.999,99: acima disso é quase certo erro de digitação

/**
 * Converte "1.234,56" em centavos. Devolve null quando o texto é ambíguo ou inválido:
 * "10.50" pode ser dez e cinquenta ou mil e cinquenta, então a pessoa precisa corrigir.
 */
export function parseReais(text: string): number | null {
  const match = /^(?:R\$)?\s*(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const [, whole = "", fraction = ""] = match;
  const cents = Number(whole.replaceAll(".", "") + fraction.padEnd(2, "0"));
  return cents <= MAX_CENTS ? cents : null;
}

/** Texto para preencher um campo editável, no formato que `parseReais` lê. */
export const centsToInput = (cents: number | null) =>
  cents === null ? "" : (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
