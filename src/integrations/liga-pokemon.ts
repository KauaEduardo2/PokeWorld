/**
 * Links para a Liga Pokémon, onde o preço é consultado. Só monta endereços: o site bloqueia acesso automático.
 * Formato conferido em 2026-12-29 contra um catálogo público de links; ver docs/ARCHITECTURE.md.
 */
const SITE = "https://www.ligapokemon.com.br/";

type LigaCard = {
  id: string;
  nameEn: string;
  number: string;
  setCode: string;
  /** Total impresso da expansão; zero nas promocionais e `null` se ainda não foi sincronizado. */
  setTotal: number | null;
  category: string;
  basicEnergy: boolean;
};

/** Nomes que a Liga escreve de outro jeito. */
const otherNames: Record<string, string> = {
  // Exceção à abreviação das energias especiais.
  "me04-086": "Nitro Fire Energy",
  "me06-134": "Nitro Fire Energy",
  "sv06.5-062": "Poké-Vital A",
  "sv08-176": "Energy Search PRO",
  "sv09-159": "Spike Energy",
  "sv09-190": "Spike Energy",
  "svp-150": "Paradise Resort (World Championships 2024)",
  "svp-213": "Feraligatr (Illustration Contest 2024)",
  "svp-214": "Pikachu (Illustration Contest 2024)",
  "svp-215": "Toxtricity ex (Illustration Contest 2024)",
  "svp-224": "Paradise Resort (World Championships 2025)",
  "svp-225": "Pikachu (World Championships 2025)",
  "mep-028": "Celebratory Fanfare (Ace Trainer Rewards)",
  "mep-092": "Paradise Resort (2026 Pokémon World Championships)",
  "mep-093": "Pikachu (2026 World Championship)",
};

/** Impressões que não estavam no catálogo da Liga, embora a expansão estivesse. */
const notListed = new Set(["sv05-186", "sv05-213", "sv06-053", "sv10-159", "sv10.5b-051", "sv10.5b-063", "mep-115"]);

const energyLetters: Record<string, string> = {
  Grass: "G",
  Fire: "R",
  Water: "W",
  Lightning: "L",
  Psychic: "P",
  Fighting: "F",
  Darkness: "D",
  Metal: "M",
};

function ligaName({ id, nameEn, category }: LigaCard) {
  const known = otherNames[id];
  if (known) return known;
  const name = nameEn.replaceAll("’", "'").replace("♀", " Female").replace("♂", " Male");
  // "Growing Grass Energy" aparece como "Growing G Energy".
  return category === "energy"
    ? name.replace(/ (\w+) Energy$/, (text, type: string) =>
        energyLetters[type] ? ` ${energyLetters[type]} Energy` : text,
      )
    : name;
}

/** `exact` diz se o link abre a impressão pedida; sem certeza, abre a busca pelo nome em vez de arriscar outra carta. */
export function ligaPokemonLink(card: LigaCard): { url: string; exact: boolean } {
  const { id, number, setCode, setTotal, basicEnergy } = card;
  const name = ligaName(card);
  if (basicEnergy || setTotal === null || notListed.has(id) || !/^\d+$/.test(number)) {
    return { url: `${SITE}?view=cards/search&card=${encodeURIComponent(name)}`, exact: false };
  }
  const total = setTotal === 0 ? "∞" : String(setTotal).padStart(3, "0");
  const label = `${name} (${number}/${total})`;
  return {
    url: `${SITE}?view=cards/card&card=${encodeURIComponent(label)}&ed=${encodeURIComponent(setCode)}&num=${number}`,
    exact: true,
  };
}
