/** Cores de uma cena: céu, morros, chão e texto. */
export type Tone = { sky: string; hill: string; ground: string; ink: string };

/** Aplica o tom do deck a um trecho da página. */
export const toneStyle = (tone: Tone) =>
  ({ "--tone-sky": tone.sky, "--tone-hill": tone.hill, "--tone-ground": tone.ground, "--tone-ink": tone.ink }) as React.CSSProperties;
