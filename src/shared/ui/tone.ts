/** Cores de uma cena: céu, morros, chão e texto. */
export type Tone = { sky: string; hill: string; ground: string; ink: string };

const mist: Tone = { sky: "#ddedeb", hill: "#bedad6", ground: "#9cc6c1", ink: "#17595a" };
const rose: Tone = { sky: "#f7e4ea", hill: "#ebc6d2", ground: "#dda6b8", ink: "#8a2f50" };
const blue: Tone = { sky: "#dfe9f8", hill: "#bcd0ee", ground: "#97b5e2", ink: "#234f91" };
const gold: Tone = { sky: "#f8edc8", hill: "#ead48e", ground: "#dcbe62", ink: "#6e5200" };

const byEnergyType: Record<string, Tone> = {
  psychic: rose,
  fire: rose,
  fairy: rose,
  water: blue,
  fighting: blue,
  metal: gold,
  lightning: gold,
};

/** Dourado de medalha: bordas das insígnias e faíscas da evolução. */
export const GOLD = "#f3cf6b";

/** Tom da cena conforme o Pokémon. Sem Pokémon ou com tipo sem tom próprio, névoa. */
export const toneOf = (card: { energyType: string | null } | null | undefined): Tone =>
  byEnergyType[card?.energyType ?? ""] ?? mist;

/** Aplica um tom a um trecho da página. */
export const toneStyle = (tone: Tone) =>
  ({
    "--tone-sky": tone.sky,
    "--tone-hill": tone.hill,
    "--tone-ground": tone.ground,
    "--tone-ink": tone.ink,
  }) as React.CSSProperties;
