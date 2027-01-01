/** Quanto o parceiro já cresceu. Vem das entregas e vale para qualquer Pokémon escolhido. */
export type Stage = 1 | 2 | 3;
export const stages: readonly Stage[] = [1, 2, 3];

/** Decks entregues que levam a cada estágio. */
export const deliveriesFor: Record<Stage, number> = { 1: 0, 2: 10, 3: 30 };

export const stageAt = (delivered: number): Stage => stages.findLast((stage) => delivered >= deliveriesFor[stage]) ?? 1;

/** O marco seguinte. Na forma final, não há. */
const nextMilestone = (stage: Stage) => (stage === 3 ? null : deliveriesFor[(stage + 1) as Stage]);

export type Form = { pokemonId: number; name: string };
type Line = { energyType: string; forms: readonly [Form, Form, Form] };

/** Na ordem da escolha, com os números da PokéAPI. A chave vai para o banco: mudá-la deixa sem parceiro quem a escolheu. */
const lines = {
  charmander: {
    energyType: "fire",
    forms: [
      { pokemonId: 4, name: "Charmander" },
      { pokemonId: 5, name: "Charmeleon" },
      { pokemonId: 6, name: "Charizard" },
    ],
  },
  squirtle: {
    energyType: "water",
    forms: [
      { pokemonId: 7, name: "Squirtle" },
      { pokemonId: 8, name: "Wartortle" },
      { pokemonId: 9, name: "Blastoise" },
    ],
  },
  bulbasaur: {
    energyType: "grass",
    forms: [
      { pokemonId: 1, name: "Bulbasaur" },
      { pokemonId: 2, name: "Ivysaur" },
      { pokemonId: 3, name: "Venusaur" },
    ],
  },
  gastly: {
    energyType: "psychic",
    forms: [
      { pokemonId: 92, name: "Gastly" },
      { pokemonId: 93, name: "Haunter" },
      { pokemonId: 94, name: "Gengar" },
    ],
  },
  dreepy: {
    energyType: "dragon",
    forms: [
      { pokemonId: 885, name: "Dreepy" },
      { pokemonId: 886, name: "Drakloak" },
      { pokemonId: 887, name: "Dragapult" },
    ],
  },
  ralts: {
    energyType: "psychic",
    forms: [
      { pokemonId: 280, name: "Ralts" },
      { pokemonId: 281, name: "Kirlia" },
      { pokemonId: 282, name: "Gardevoir" },
    ],
  },
  riolu: {
    energyType: "fighting",
    forms: [
      { pokemonId: 447, name: "Riolu" },
      { pokemonId: 448, name: "Lucario" },
      { pokemonId: 10059, name: "Mega Lucario" },
    ],
  },
  gible: {
    energyType: "fighting",
    forms: [
      { pokemonId: 443, name: "Gible" },
      { pokemonId: 444, name: "Gabite" },
      { pokemonId: 445, name: "Garchomp" },
    ],
  },
} satisfies Record<string, Line>;

export type PartnerId = keyof typeof lines;
export const partnerIds = Object.keys(lines) as PartnerId[];
export const isPartnerId = (id: string): id is PartnerId => Object.hasOwn(lines, id);
export const energyTypeOf = (id: PartnerId): string => lines[id].energyType;

export function formAt(id: PartnerId, stage: Stage): Form {
  const { forms }: Line = lines[id];
  return forms[stage - 1]!;
}

/** O parceiro como a tela o mostra. `stage` é o já comemorado: a forma nova só aparece na evolução. */
export type Mascot = { id: PartnerId; stage: Stage };
export type Evolution = { id: PartnerId; from: Stage; to: Stage };

/** O estágio alcançado não volta: cancelar uma entrega só aumenta o que falta para o próximo. */
export function progressText({ stage }: Mascot, delivered: number) {
  const milestone = nextMilestone(stage);
  if (milestone === null) return "Chegou à forma final";
  const missing = milestone - delivered;
  if (missing <= 0) return "Pronto para evoluir";
  return `${missing === 1 ? "Falta 1 entrega" : `Faltam ${missing} entregas`} para evoluir`;
}

/** De 0 a 1, para a barra que acompanha o texto. Na forma final, não há barra. */
export function progressRatio({ stage }: Mascot, delivered: number) {
  const milestone = nextMilestone(stage);
  return milestone && Math.min(1, delivered / milestone);
}

/** Enquanto a forma nova não aparece. */
export const evolvingTitle = ({ id, from }: Evolution) => `${formAt(id, from).name} está evoluindo`;
export const evolutionTitle = ({ id, from, to }: Evolution) =>
  `${formAt(id, from).name} evoluiu para ${formAt(id, to).name}`;
