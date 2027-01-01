import type { Card } from "@/modules/catalog/domain/card";
import { exportLine } from "./export-list";
import { isIgnoredLine, textLines, type ListLine } from "./import-list";

const exactLine = (card: Card, quantity: number): ListLine => ({
  raw: exportLine(card, quantity),
  quantity,
  cardId: card.id,
  chosen: false,
});

/**
 * Troca cópias de uma impressão por outra da mesma carta, no texto e nas linhas da lista.
 * As outras linhas não são relidas: depois de uma rotação, isso mudaria o que ninguém pediu.
 * A linha dividida passa a dizer a impressão exata: só com a quantidade nova, poderia repetir o texto de outra linha, e as escolhas são guardadas por texto.
 */
export function swapPrint(text: string, lines: readonly ListLine[], from: Card, to: Card, quantity: number) {
  const queue = [...lines];
  const swapped: ListLine[] = [];
  let left = quantity;

  const written = text.split(/\r?\n/).flatMap((original) => {
    const [line] = textLines(original);
    if (!line || isIgnoredLine(line.text)) return [original];
    const current = queue.shift();
    if (!current) throw new Error("A lista gravada tem menos linhas que o texto.");
    const moved = current.cardId === from.id ? Math.min(left, current.quantity) : 0;
    if (moved === 0) {
      swapped.push(current);
      return [original];
    }
    left -= moved;
    const kept = current.quantity - moved;
    const next = [...(kept > 0 ? [exactLine(from, kept)] : []), exactLine(to, moved)];
    swapped.push(...next);
    return next.map(({ raw }) => raw);
  });
  if (queue.length > 0) throw new Error("A lista gravada tem mais linhas que o texto.");
  if (left > 0) throw new Error("A lista não tem tantas cópias desta carta.");
  return { text: written.join("\n"), lines: swapped };
}
