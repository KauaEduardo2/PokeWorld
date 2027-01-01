import { normalizeText } from "@/shared/text";

const CODES: Record<string, string> = {
  g: "grass",
  r: "fire",
  w: "water",
  l: "lightning",
  p: "psychic",
  f: "fighting",
  d: "darkness",
  m: "metal",
};
const BASIC = new RegExp(`^(${Object.values(CODES).join("|")}) energy$`);

/** "Basic {R} Energy", "Basic Fire Energy" e "Fire Energy" são a mesma energia: "fire energy". */
export const energyKey = (name: string) =>
  normalizeText(name)
    .replace(/\{(\w)\}/, (_, code: string) => CODES[code] ?? code)
    .replace(/^basic /, "");

/** Pelo nome em inglês. */
export const isBasicEnergyName = (nameEn: string) => BASIC.test(energyKey(nameEn));
