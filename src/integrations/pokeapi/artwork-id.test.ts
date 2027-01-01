import { expect, it } from "vitest";
import { artworkIdFor, type ArtworkIndex } from "./artwork-id";

const index: ArtworkIndex = {
  idByName: new Map([
    ["lucario-mega", 10059],
    ["charizard-mega-x", 10034],
    ["exeggutor-alola", 10114],
    ["ogerpon-wellspring-mask", 10273],
    ["baxcalibur-mega", 10325],
    ["heracross", 214],
    ["rotom", 479],
    ["rotom-heat", 10008],
    ["giratina-altered", 487],
    ["nidoran-f", 29],
    ["iron-leaves", 1010],
  ]),
  available: new Set([448, 6, 103, 1017, 35, 998, 10059, 10034, 10114, 10273, 214, 479, 10008, 487, 29, 1010]),
};

it.each([
  ["Lucario", 448, 448],
  ["Mega Lucario ex", 448, 10059],
  ["Mega Charizard X ex", 6, 10034],
  ["Alolan Exeggutor", 103, 10114],
  ["Wellspring Mask Ogerpon ex", 1017, 10273],
  ["Lillie's Clefairy ex", 35, 35],
  ["Mega Baxcalibur ex", 998, 998], // a forma existe, mas ainda sem arte publicada
  ["Heracross", undefined, 214],
  ["Heat Rotom ex", undefined, 10008],
  ["Giratina", undefined, 487],
  ["Nidoran♀", undefined, 29],
  ["Iron Leaves ex", undefined, 1010],
  ["Desconhecido", 9999, null],
  ["Sem número", undefined, null],
])("%s usa a arte certa", (name, dexId, expected) => {
  expect(artworkIdFor(name, dexId, index)).toBe(expected);
});
