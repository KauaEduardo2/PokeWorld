import "server-only";
import { z } from "zod";
import { requestJson } from "../http";
import type { ArtworkIndex } from "./artwork-id";

const POKEMON = "https://pokeapi.co/api/v2/pokemon?limit=5000";
const FILES = "https://api.github.com/repos/PokeAPI/sprites/git/trees/master:sprites/pokemon/other/official-artwork";

const pokemonList = z.object({ results: z.array(z.object({ name: z.string(), url: z.string() })) });
const fileList = z.object({ truncated: z.literal(false), tree: z.array(z.object({ path: z.string() })) });

/** Nomes da PokéAPI e números que têm arte publicada. São só dois pedidos. */
export async function fetchArtworkIndex(): Promise<ArtworkIndex> {
  const [pokemon, files] = await Promise.all([requestJson(POKEMON), requestJson(FILES)]);
  const available = new Set(
    fileList.parse(files).tree.flatMap(({ path }) => (/^\d+\.png$/.test(path) ? [Number.parseInt(path, 10)] : [])),
  );
  const idByName = new Map(
    pokemonList.parse(pokemon).results.map(({ name, url }) => [name, Number(/\/(\d+)\/$/.exec(url)?.[1])]),
  );
  return { idByName, available };
}
