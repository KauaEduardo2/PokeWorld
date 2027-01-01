export type ArtworkIndex = { idByName: ReadonlyMap<string, number>; available: ReadonlySet<number> };

const REGIONS: Record<string, string> = { Alolan: "alola", Galarian: "galar", Hisuian: "hisui", Paldean: "paldea" };

const slug = (text: string) =>
  text
    .replace("♀", "-f")
    .replace("♂", "-m")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A partir daqui a PokéAPI numera formas, não espécies. */
const FIRST_FORM_ID = 10_000;

const pokemonName = (cardName: string) => cardName.replace(/^.*?['’]s /, "").replace(/ ex$/, "");

/** Nomes que a forma da carta pode ter na PokéAPI: "Mega Lucario ex" é "lucario-mega", e "Heat Rotom", "rotom-heat". */
function formNames(name: string) {
  const mega = /^Mega (.+?)(?: ([XYZ]))?$/.exec(name);
  if (mega) return [`${slug(mega[1]!)}-mega${mega[2] ? `-${mega[2].toLowerCase()}` : ""}`];
  const region = /^(\w+) (.+)$/.exec(name);
  if (region && REGIONS[region[1]!]) return [`${slug(region[2]!)}-${REGIONS[region[1]!]}`];
  const mask = /^(\w+ Mask) (.+)$/.exec(name);
  if (mask) return [`${slug(mask[2]!)}-${slug(mask[1]!)}`];
  const pair = /^(\w+) (\w+)$/.exec(name);
  return pair ? [`${slug(pair[2]!)}-${slug(pair[1]!)}`] : [];
}

/** Expansões recém-lançadas chegam sem o número do Pokémon. "Giratina" aparece na PokéAPI como "giratina-altered". */
function speciesId(name: string, idByName: ArtworkIndex["idByName"]) {
  const wanted = slug(name);
  const exact = idByName.get(wanted);
  if (exact !== undefined) return exact;
  for (const [candidate, id] of idByName) if (id < FIRST_FORM_ID && candidate.startsWith(`${wanted}-`)) return id;
  return undefined;
}

/** Número da arte de um Pokémon. Forma sem arte própria usa a comum; sem nenhuma, fica vazio. */
export function artworkIdFor(
  cardName: string,
  dexId: number | undefined,
  { idByName, available }: ArtworkIndex,
): number | null {
  const name = pokemonName(cardName);
  const candidates = [...formNames(name).map((form) => idByName.get(form)), dexId ?? speciesId(name, idByName)];
  return candidates.find((id) => id !== undefined && available.has(id)) ?? null;
}
