import { cardImageUrl, limitlessImage } from "./card-images";

/** Símbolo oficial do tipo, recortado de uma carta. Centro e diâmetro são frações da largura e da altura da imagem. */
export type EnergySymbolSource = { url: string; x: number; y: number; diameter: number; ratio: number };

/** Nas energias básicas o símbolo é grande e fica no centro. */
const fromEnergy = (number: string): EnergySymbolSource => ({
  url: limitlessImage("MEE", number, "PT"),
  x: 0.5,
  y: 0.529,
  diameter: 0.468,
  ratio: 640 / 460,
});
/** Dragão e Incolor não têm energia básica: vêm do canto da carta de um Pokémon do tipo. */
const fromPokemon = (path: string): EnergySymbolSource => ({
  url: cardImageUrl(`https://assets.tcgdex.net/pt/${path}`, "high"),
  x: 0.9132,
  y: 0.0594,
  diameter: 0.0698,
  ratio: 825 / 600,
});

export const energySymbols: Readonly<Record<string, EnergySymbolSource>> = {
  grass: fromEnergy("1"),
  fire: fromEnergy("2"),
  water: fromEnergy("3"),
  lightning: fromEnergy("4"),
  psychic: fromEnergy("5"),
  fighting: fromEnergy("6"),
  darkness: fromEnergy("7"),
  metal: fromEnergy("8"),
  dragon: fromPokemon("me/me06/072"),
  colorless: fromPokemon("me/me06/077"),
};
