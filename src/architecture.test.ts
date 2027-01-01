import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Cada camada só usa as de baixo. `actions.ts` fica acima do resto do servidor porque junta módulos:
 * a venda entregue também dá insígnia. `workspace` é o estado do negócio no navegador, abaixo das telas.
 */
const layers = ["domain", "server", "actions", "workspace", "ui"] as const;
type Layer = (typeof layers)[number];
type Import = { from: string; to: string; typeOnly: boolean };

const files = globSync("src/**/*.{ts,tsx}")
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => !file.startsWith("src/generated/") && !file.endsWith(".test.ts"));
const known = new Set(files);

const imports: Import[] = files.flatMap((from) =>
  [...readFileSync(from, "utf8").matchAll(/^(?:import|export)\s(type\s)?[^;]*?from\s"([^"]+)"/gm)].flatMap(
    ([, type, target = ""]) => {
      const base = target.startsWith("@/")
        ? `src/${target.slice(2)}`
        : path.posix.join(path.posix.dirname(from), target);
      const to = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((file) => known.has(file));
      return to ? [{ from, to, typeOnly: Boolean(type) }] : [];
    },
  ),
);

function placeOf(file: string): { module: string; layer: Layer } | null {
  const [, module, folder, name] = /^src\/modules\/([^/]+)\/([^/]+)(?:\/(.+))?$/.exec(file) ?? [];
  if (!module || !folder) return null;
  if (module === "workspace") return { module, layer: "workspace" };
  return { module, layer: folder === "server" && name === "actions.ts" ? "actions" : (folder as Layer) };
}

/** O primeiro caminho que volta ao começo, ou `null`. */
function findCycle(edges: readonly (readonly [string, string])[]) {
  const next = Map.groupBy(edges, ([from]) => from);
  const finished = new Set<string>();
  const visit = (node: string, trail: string[]): string[] | null => {
    if (trail.includes(node)) return [...trail.slice(trail.indexOf(node)), node];
    if (finished.has(node)) return null;
    for (const [, to] of next.get(node) ?? []) {
      const cycle = visit(to, [...trail, node]);
      if (cycle) return cycle;
    }
    finished.add(node);
    return null;
  };
  for (const node of next.keys()) {
    const cycle = visit(node, []);
    if (cycle) return cycle;
  }
  return null;
}

describe("arquitetura", () => {
  const between = imports.flatMap(({ from, to, typeOnly }) => {
    const [a, b] = [placeOf(from), placeOf(to)];
    return a && b ? [{ from, to, typeOnly, a, b }] : [];
  });

  it("lê as ligações de verdade", () => {
    expect(between.length).toBeGreaterThan(200);
    expect(
      findCycle([
        ["a", "b"],
        ["b", "c"],
        ["c", "a"],
      ]),
    ).toEqual(["a", "b", "c", "a"]);
    expect(
      findCycle([
        ["a", "b"],
        ["a", "c"],
        ["b", "c"],
      ]),
    ).toBeNull();
  });

  it("todo arquivo de módulo está em uma camada", () => {
    expect(
      files.filter((file) => file.startsWith("src/modules/") && !layers.includes(placeOf(file)?.layer as Layer)),
    ).toEqual([]);
  });

  it("nenhum arquivo depende de si mesmo por uma volta", () => {
    expect(findCycle(imports.map(({ from, to }) => [from, to]))).toBeNull();
  });

  it("nenhuma camada usa a de cima", () => {
    const upward = between.filter(({ a, b }) => layers.indexOf(b.layer) > layers.indexOf(a.layer));
    expect(upward.map(({ from, to }) => `${from} > ${to}`)).toEqual([]);
  });

  it("a tela só alcança o servidor pelas ações", () => {
    const direct = between.filter(
      ({ a, b, typeOnly }) => layers.indexOf(a.layer) > 2 && b.layer === "server" && !typeOnly,
    );
    expect(direct.map(({ from, to }) => `${from} > ${to}`)).toEqual([]);
  });

  it.each(layers)("em %s, dois módulos não dependem um do outro", (layer) => {
    const edges = between.filter(({ a, b }) => a.layer === layer && b.layer === layer && a.module !== b.module);
    expect(findCycle(edges.map(({ a, b }) => [a.module, b.module]))).toBeNull();
  });

  it("o que é compartilhado não conhece nenhum módulo", () => {
    const shared = imports.filter(
      ({ from, to }) => /^src\/(shared|integrations)\//.test(from) && to.startsWith("src/modules/"),
    );
    expect(shared.map(({ from, to }) => `${from} > ${to}`)).toEqual([]);
  });
});
