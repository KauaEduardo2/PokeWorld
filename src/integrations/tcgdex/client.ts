import "server-only";
import { z } from "zod";
import { mapLimited, requestJson } from "../http";

const API = "https://api.tcgdex.net/v2";
const PARALLEL = 10;

const brief = z.object({ id: z.string(), localId: z.string(), name: z.string(), image: z.string().optional() });
const setDetail = z.object({
  id: z.string(),
  name: z.string(),
  abbreviation: z.object({ official: z.string() }),
  releaseDate: z.iso.date(),
  cardCount: z.object({ official: z.number().int().min(0).max(999) }),
  cards: z.array(brief),
});
const cardDetail = z.object({
  id: z.string(),
  localId: z.string(),
  name: z.string(),
  category: z.enum(["Pokemon", "Trainer", "Energy"]),
  dexId: z.array(z.number().int()).optional(),
  types: z.array(z.string()).optional(),
  energyType: z.string().optional(),
  regulationMark: z.string().optional(),
  rarity: z.string().optional(),
  stage: z.string().optional(),
  trainerType: z.string().optional(),
  hp: z.number().optional(),
  attacks: z
    .array(z.object({ name: z.string().optional(), damage: z.union([z.number(), z.string()]).optional() }))
    .optional(),
  abilities: z.array(z.object({ name: z.string().optional() })).optional(),
  set: z.object({ id: z.string() }),
});

export type TcgdexBrief = z.infer<typeof brief>;
export type TcgdexSet = z.infer<typeof setDetail>;
export type TcgdexCard = z.infer<typeof cardDetail>;
type Language = "en" | "pt";

export const fetchCardsByMark = async (language: Language, mark: string) =>
  z.array(brief).parse(await requestJson(`${API}/${language}/cards?regulationMark=eq:${encodeURIComponent(mark)}`));

export const fetchSets = (language: Language, ids: readonly string[]) =>
  mapLimited(ids, PARALLEL, async (id) =>
    setDetail.parse(await requestJson(`${API}/${language}/sets/${encodeURIComponent(id)}`)),
  );

export const fetchCards = (ids: readonly string[]) =>
  mapLimited(ids, PARALLEL, async (id) =>
    cardDetail.parse(await requestJson(`${API}/en/cards/${encodeURIComponent(id)}`)),
  );
