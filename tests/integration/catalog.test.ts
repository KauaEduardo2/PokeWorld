import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentMarks, loadCatalog, loadReleaseDays } from "@/modules/catalog/server/catalog";
import { downloadCatalog, saveCatalog, type CatalogCard } from "@/modules/catalog/server/sync";
import { db } from "@/shared/db";
import { createContext, resetTestDatabase } from "../support/database";

const set = {
  id: "sv06",
  nameEn: "Twilight Masquerade",
  namePt: "Máscaras do Crepúsculo",
  code: "TWM",
  releaseDate: new Date("2024-05-24"),
  printedTotal: 167,
};
const card = (number: string, changes: Partial<CatalogCard> = {}): CatalogCard => ({
  id: `sv06-${number}`,
  setId: "sv06",
  number,
  nameEn: "Dreepy",
  namePt: "Dreepy",
  category: "pokemon",
  regulationMark: "H",
  isBasicEnergy: false,
  artworkId: 885,
  energyType: "dragon",
  imageUrl: null,
  gameplayKey: null,
  stage: "basic",
  trainerType: null,
  isAceSpec: false,
  ...changes,
});

beforeEach(resetTestDatabase);
afterEach(() => vi.unstubAllGlobals());

describe("rotação", () => {
  it("vale a mais recente já em vigor, no dia de São Paulo", async () => {
    const future = await db.formatRotation.create({
      data: {
        effectiveFrom: new Date("2027-04-09"),
        sourceUrl: "teste",
        marks: { create: [{ mark: "I" }, { mark: "J" }] },
      },
    });
    try {
      expect(await currentMarks(new Date("2027-04-09T02:59:00Z"))).toEqual(["H", "I", "J"]);
      expect(await currentMarks(new Date("2027-04-09T03:00:00Z"))).toEqual(["I", "J"]);
      await expect(currentMarks(new Date("2020-01-01T12:00:00Z"))).rejects.toThrow(/rotação/);
    } finally {
      await db.formatRotation.delete({ where: { id: future.id } });
    }
  });
});

describe("gravação do catálogo", () => {
  it("cria, altera só o que mudou e tira de uso sem apagar", async () => {
    const first = [card("128"), card("129"), card("130")];
    expect(await saveCatalog({ sets: [set], cards: first })).toMatchObject({ created: 3, updated: 0, retired: 0 });
    expect(await saveCatalog({ sets: [set], cards: first })).toMatchObject({ created: 0, updated: 0, retired: 0 });
    expect(
      await saveCatalog({ sets: [set], cards: [card("128"), card("129", { namePt: "Novo nome" })] }),
    ).toMatchObject({ created: 0, updated: 1, retired: 1 });

    expect(await db.card.count()).toBe(3);
    const { cards } = await loadCatalog(await createContext("Loja A"));
    expect(cards.map(({ id, name, setCode, costCents }) => ({ id, name, setCode, costCents }))).toEqual([
      { id: "sv06-128", name: "Dreepy", setCode: "TWM", costCents: 50 },
      { id: "sv06-129", name: "Novo nome", setCode: "TWM", costCents: 50 },
    ]);
    expect(await saveCatalog({ sets: [set], cards: first })).toMatchObject({ created: 0, updated: 2, retired: 0 });
  });
  it("diz o dia de lançamento de cada expansão, sem mudar com o fuso", async () => {
    await saveCatalog({ sets: [set], cards: [card("128")] });
    expect(await loadReleaseDays()).toEqual({ [set.namePt]: "2024-05-24" });
  });
  it("entrega em cada carta especial a versão comum", async () => {
    await saveCatalog({
      sets: [set],
      cards: [
        card("130", { gameplayKey: "dragapult" }),
        card("200", { gameplayKey: "dragapult" }),
        card("201", { gameplayKey: "outra" }),
      ],
    });
    const { cards } = await loadCatalog(await createContext("Loja A"));
    expect(cards.map(({ id, commonId }) => [id, commonId])).toEqual([
      ["sv06-130", null],
      ["sv06-200", "sv06-130"],
      ["sv06-201", null],
    ]);
  });
  it("preenche a chave da versão comum em carta que já estava no banco", async () => {
    await saveCatalog({ sets: [set], cards: [card("130")] });
    expect(await saveCatalog({ sets: [set], cards: [card("130", { gameplayKey: "dragapult" })] })).toMatchObject({
      created: 0,
      updated: 1,
    });
    expect(await db.card.findUnique({ where: { id: "sv06-130" } })).toMatchObject({ gameplayKey: "dragapult" });
  });
  it("preenche estágio, tipo de treinador e ACE SPEC em carta que já estava no banco", async () => {
    await saveCatalog({ sets: [set], cards: [card("165", { category: "trainer", stage: null, isAceSpec: null })] });
    expect(
      await saveCatalog({
        sets: [set],
        cards: [card("165", { category: "trainer", stage: null, trainerType: "item", isAceSpec: true })],
      }),
    ).toMatchObject({ created: 0, updated: 1 });
    const { cards } = await loadCatalog(await createContext("Loja A"));
    expect(cards[0]).toMatchObject({ stage: null, trainerType: "item", aceSpec: true });
  });
  it("a versão simples é uma que ainda está na rotação, mesmo antes da próxima sincronização", async () => {
    await saveCatalog({
      sets: [set],
      cards: [
        card("130", { gameplayKey: "a", regulationMark: "G" }),
        card("200", { gameplayKey: "a", regulationMark: "I" }),
      ],
    });
    const { cards } = await loadCatalog(await createContext("Loja A"));
    expect(cards.map(({ id, simpleId }) => [id, simpleId])).toEqual([
      ["sv06-130", "sv06-200"],
      ["sv06-200", "sv06-200"],
    ]);
  });
  it("recusa resposta vazia ou muito menor, sem mexer no que há", async () => {
    await saveCatalog({ sets: [set], cards: ["1", "2", "3", "4"].map((number) => card(number)) });
    await expect(saveCatalog({ sets: [set], cards: [] })).rejects.toThrow(/Nada foi alterado/);
    await expect(saveCatalog({ sets: [set], cards: [card("1")] })).rejects.toThrow(/Nada foi alterado/);
    expect(await db.card.count({ where: { active: true } })).toBe(4);
  });
  it("uma carta inválida desfaz tudo", async () => {
    await expect(
      saveCatalog({ sets: [set], cards: [card("1"), card("2", { setId: "nao-existe" })] }),
    ).rejects.toThrow();
    expect([await db.card.count(), await db.cardSet.count()]).toEqual([0, 0]);
  });
});

describe("download do catálogo", () => {
  const brief = (id: string, name: string, image?: string) => ({ id, localId: id.split("-")[1], name, image });
  const energySet = (id: string, code: string, name: string) => ({
    id,
    name: code,
    abbreviation: { official: code },
    releaseDate: "2025-01-01",
    cardCount: { official: 24 },
    cards: [brief(`${id}-013`, name)],
  });
  const responses: Record<string, unknown> = {
    "/en/cards?regulationMark=eq:H": [brief("sv06-128", "Dreepy", "https://assets.tcgdex.net/en/sv/sv06/128")],
    "/pt/cards?regulationMark=eq:H": [brief("sv06-128", "Dreepy", "https://assets.tcgdex.net/pt/sv/sv06/128")],
    "/en/cards/sv06-128": {
      ...brief("sv06-128", "Dreepy"),
      category: "Pokemon",
      dexId: [885],
      types: ["Dragon"],
      regulationMark: "H",
      set: { id: "sv06" },
    },
    "/en/sets/sv06": {
      id: "sv06",
      name: "Twilight Masquerade",
      abbreviation: { official: "TWM" },
      releaseDate: "2024-05-24",
      cardCount: { official: 167 },
      cards: [],
    },
    "/pt/sets/sv06": {
      id: "sv06",
      name: "Máscaras do Crepúsculo",
      abbreviation: { official: "TWM" },
      releaseDate: "2024-05-24",
      cardCount: { official: 167 },
      cards: [],
    },
    "/en/sets/mee": energySet("mee", "MEE", "Basic Psychic Energy"),
    "/pt/sets/mee": energySet("mee", "MEE", "Energia Psíquica"),
    "/en/sets/sve": energySet("sve", "SVE", "Psychic Energy"),
    "/pt/sets/sve": energySet("sve", "SVE", "Energia Psíquica"),
    "pokemon?limit=5000": { results: [{ name: "dreepy", url: "https://pokeapi.co/api/v2/pokemon/885/" }] },
    "official-artwork": { truncated: false, tree: [{ path: "885.png" }] },
  };
  function stub(changes: Record<string, unknown> = {}, images = /tcgdex\.net\/pt|MEE_013_R_PT/) {
    const all = { ...responses, ...changes };
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      // Por padrão, a reserva só tem a imagem em português da MEE.
      if (init?.method === "HEAD") return new Response(null, { status: images.test(url) ? 200 : 404 });
      const key = Object.keys(all).find((end) => url.endsWith(end));
      return key ? Response.json(all[key]) : new Response(null, { status: 404 });
    });
  }

  it("junta nomes, imagens em português e energias básicas com a imagem da fonte reserva", async () => {
    stub({ "/en/sets/sve": { ...energySet("sve", "SVE", "Psychic Energy"), name: "SVE Black Star Promos" } });
    const { cards, sets } = await downloadCatalog(["H"]);
    // Promocional não tem total impresso, mesmo que a fonte informe um.
    expect(sets.map(({ id, printedTotal }) => [id, printedTotal])).toEqual([
      ["sv06", 167],
      ["mee", 24],
      ["sve", 0],
    ]);
    expect(cards.find((item) => item.id === "sv06-128")).toMatchObject({
      category: "pokemon",
      artworkId: 885,
      energyType: "dragon",
      imageUrl: "https://assets.tcgdex.net/pt/sv/sv06/128",
    });
    expect(cards.find((item) => item.id === "mee-013")).toMatchObject({
      namePt: "Energia Psíquica",
      isBasicEnergy: true,
      regulationMark: null,
      imageUrl: expect.stringMatching(/MEE_013_R_PT_LG\.png$/),
    });
    expect(cards.find((item) => item.id === "sve-013")).toMatchObject({ isBasicEnergy: true, imageUrl: null });
  });
  it("reconhece a mesma carta em outra impressão pelo que ela faz, e não só pelo nome", async () => {
    const detail = (id: string, damage: number, type = "Dragon") => ({
      ...(responses["/en/cards/sv06-128"] as object),
      id,
      localId: id.split("-")[1],
      hp: 70,
      types: [type],
      attacks: [{ name: "Bite", damage }],
    });
    stub({
      "/en/cards?regulationMark=eq:H": ["sv06-128", "sv06-190", "sv06-191", "sv06-192"].map((id) =>
        brief(id, "Dreepy"),
      ),
      "/en/cards/sv06-128": detail("sv06-128", 40),
      "/en/cards/sv06-190": detail("sv06-190", 40),
      "/en/cards/sv06-191": detail("sv06-191", 50),
      "/en/cards/sv06-192": detail("sv06-192", 40, "Psychic"), // como os dois Bronzor, iguais em tudo menos no tipo
    });
    const { cards } = await downloadCatalog(["H"]);
    const key = (id: string) => cards.find((item) => item.id === id)!.gameplayKey;
    expect(key("sv06-128")).toMatch(/^[0-9a-f]{16}$/);
    expect(key("sv06-190")).toBe(key("sv06-128"));
    expect(key("sv06-191")).not.toBe(key("sv06-128"));
    expect(key("sv06-192")).not.toBe(key("sv06-128"));
    expect(key("mee-013")).toBeNull();
  });
  it("guarda estágio e tipo de treinador, e reconhece o ACE SPEC também na impressão promocional", async () => {
    const trainer = (id: string, name: string, rarity: string) => ({
      ...brief(id, name),
      category: "Trainer",
      trainerType: "Item",
      rarity,
      regulationMark: "H",
      set: { id: "sv06" },
    });
    stub({
      "/en/cards?regulationMark=eq:H": [
        brief("sv06-128", "Dreepy"),
        brief("sv06-165", "Unfair Stamp"),
        brief("sv06-300", "Unfair Stamp"),
        brief("sv06-150", "Ultra Ball"),
      ],
      "/en/cards/sv06-128": { ...(responses["/en/cards/sv06-128"] as object), stage: "Stage1" },
      "/en/cards/sv06-165": trainer("sv06-165", "Unfair Stamp", "ACE SPEC Rare"),
      "/en/cards/sv06-300": trainer("sv06-300", "Unfair Stamp", "Promo"),
      "/en/cards/sv06-150": trainer("sv06-150", "Ultra Ball", "Uncommon"),
    });
    const { cards } = await downloadCatalog(["H"]);
    const details = (id: string) => {
      const { stage, trainerType, isAceSpec } = cards.find((item) => item.id === id)!;
      return [stage, trainerType, isAceSpec];
    };
    expect(["sv06-128", "sv06-165", "sv06-300", "sv06-150", "mee-013"].map(details)).toEqual([
      ["stage1", null, false],
      [null, "item", true],
      [null, "item", true],
      [null, "item", false],
      [null, null, false],
    ]);
  });
  it("troca de fonte quando a imagem anunciada não existe, sem repetir a conferência já feita", async () => {
    const image = async (checked?: Set<string>) =>
      (await downloadCatalog(["H"], checked)).cards.find((item) => item.id === "sv06-128")!.imageUrl;
    stub({}, /tcgdex\.net\/en/);
    expect(await image()).toBe("https://assets.tcgdex.net/en/sv/sv06/128");
    stub({}, /TWM_128_R_PT/);
    expect(await image()).toMatch(/TWM_128_R_PT_LG\.png$/);
    stub({}, /nenhuma/);
    expect(await image()).toBeNull();
    expect(await image(new Set(["https://assets.tcgdex.net/pt/sv/sv06/128"]))).toBe(
      "https://assets.tcgdex.net/pt/sv/sv06/128",
    );
  });
  it("interrompe diante de resposta inesperada ou imagem de fonte não liberada", async () => {
    stub({ "/en/cards/sv06-128": { id: "sv06-128" } });
    await expect(downloadCatalog(["H"])).rejects.toThrow();
    stub({ "/pt/cards?regulationMark=eq:H": [brief("sv06-128", "Dreepy", "https://exemplo.com/a.png")] });
    await expect(downloadCatalog(["H"])).rejects.toThrow(/não liberada/);
  });
});
