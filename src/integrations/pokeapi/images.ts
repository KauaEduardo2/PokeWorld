/** Arte oficial pelo número da PokéAPI. Formas Mega têm número próprio, acima de 10000. */
export function artworkUrl(pokemonId: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemonId}.png`;
}
