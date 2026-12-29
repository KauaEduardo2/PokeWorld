import { describe, expect, it } from "vitest";
import { formatCents, parseReais } from "./money";

describe("valor digitado em reais", () => {
  it.each([
    ["289,90", 28990],
    ["1.234,56", 123456],
    ["R$ 1.234,5", 123450],
    ["1234", 123400],
    ["1.234", 123400],
    [" 0 ", 0],
    ["0,07", 7],
    ["4,35", 435], // 4.35 * 100 em ponto flutuante dá 434.99999999999994
  ])("%s vira %i centavos", (text, cents) => {
    expect(parseReais(text)).toBe(cents);
  });

  it.each(["", "abc", "10.50", "1,234", "-5", "1,2,3", "12.34,00", "1e3", "99999999999"])(
    "recusa %j em vez de adivinhar",
    (text) => {
      expect(parseReais(text)).toBeNull();
    },
  );
});

describe("zero", () => {
  it("nunca aparece negativo", () => {
    expect(formatCents(-0)).toBe(formatCents(0));
  });
});
