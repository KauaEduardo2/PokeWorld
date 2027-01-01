import { describe, expect, it } from "vitest";
import { fromTable, toTable } from "./table";

describe("lista em tabela", () => {
  it("volta igual, inclusive com campos vazios", () => {
    const items = [
      { id: "a", note: null, count: 0 },
      { id: "b", note: "x", count: 2 },
    ];
    expect(toTable(items)).toEqual({
      keys: ["id", "note", "count"],
      rows: [
        ["a", null, 0],
        ["b", "x", 2],
      ],
    });
    expect(fromTable(toTable(items))).toEqual(items);
  });
  it("aceita lista vazia", () => {
    expect(fromTable(toTable([]))).toEqual([]);
  });
});
