import { describe, expect, it } from "vitest";
import { gridOf, layoutSections, visibleItems } from "./grid";

describe("lista que só monta o que aparece", () => {
  it("usa três colunas no celular e, com mais largura, cartas de ao menos 150 px", () => {
    expect(gridOf(362).columns).toBe(3);
    expect(gridOf(790)).toMatchObject({ columns: 4 });
    for (const width of [480, 700, 1000, 1500]) expect(gridOf(width).cardWidth).toBeGreaterThanOrEqual(150);
  });
  it("a grade ocupa a largura exata", () => {
    const { columns, cardWidth, gap } = gridOf(790);
    expect(columns * cardWidth + (columns - 1) * gap).toBeCloseTo(790);
  });
  it("empilha as seções, sem espaço para as vazias", () => {
    const grid = gridOf(790);
    const { sections, height } = layoutSections([9, 0, 2], grid, 40);
    expect(sections.map((section) => section?.top ?? null)).toEqual([0, null, 40 + 3 * grid.rowHeight]);
    expect(height).toBe(40 + 3 * grid.rowHeight + 40 + grid.rowHeight);
  });
  it("em qualquer rolagem cobre a janela e monta poucas cartas", () => {
    const grid = gridOf(790);
    const { sections, height } = layoutSections([1921], grid, 40);
    const section = sections[0]!;
    for (let top = 0; top < height; top += 997) {
      const { first, last } = visibleItems(section, grid, { top, bottom: top + 700 }, 400);
      expect(last - first).toBeLessThanOrEqual(32);
      for (const edge of [top, top + 700]) {
        const item = Math.min(1920, Math.max(0, Math.floor((edge - 40) / grid.rowHeight) * grid.columns));
        expect(item >= first && item < last).toBe(true);
      }
    }
  });
  it("fora da janela não monta nada", () => {
    const grid = gridOf(790);
    const { sections } = layoutSections([4, 400], grid, 40);
    expect(visibleItems(sections[0]!, grid, { top: 9000, bottom: 9700 }, 400)).toEqual({ first: 4, last: 4 });
  });
});
