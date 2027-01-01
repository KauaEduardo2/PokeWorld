/** Medidas em pixels da tela. */
const MIN_CARD = 150;
const PHONE_WIDTH = 480;
const PHONE_COLUMNS = 3;
/** Espaço do botão de somar, metade para fora da carta. */
const CONTROL = 16;

export type Grid = { columns: number; cardWidth: number; gap: number; rowHeight: number };
export type Section = { top: number; count: number; rowsTop: number };

/** Colunas que cabem na largura. */
export function gridOf(width: number): Grid {
  const phone = width < PHONE_WIDTH;
  const gap = phone ? 12 : 18;
  const columns = phone ? PHONE_COLUMNS : Math.floor((width + gap) / (MIN_CARD + gap));
  const cardWidth = (width - (columns - 1) * gap) / columns;
  return { columns, cardWidth, gap, rowHeight: (cardWidth * 88) / 63 + CONTROL + (phone ? 18 : 24) };
}

/** Posição de cada seção, com espaço para o título. Seção vazia não ocupa lugar. */
export function layoutSections(counts: readonly number[], grid: Grid, heading: number) {
  let height = 0;
  const sections = counts.map((count): Section | null => {
    if (count === 0) return null;
    const section = { top: height, count, rowsTop: height + heading };
    height = section.rowsTop + Math.ceil(count / grid.columns) * grid.rowHeight;
    return section;
  });
  return { sections, height };
}

/** Itens da seção perto da janela, com `spare` de folga acima e abaixo. `last` não entra. */
export function visibleItems(
  { rowsTop, count }: Section,
  { columns, rowHeight }: Grid,
  view: { top: number; bottom: number },
  spare: number,
) {
  const at = (row: number) => Math.min(count, Math.max(0, row * columns));
  const first = at(Math.floor((view.top - spare - rowsTop) / rowHeight));
  return { first, last: Math.max(first, at(Math.ceil((view.bottom + spare - rowsTop) / rowHeight))) };
}
