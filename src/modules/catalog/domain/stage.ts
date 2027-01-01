type Staged = { nameEn: string; stage: string | null };

/** "N's Zoroark ex" e "Mega Golurk ex" são Zoroark e Golurk; "Bloodmoon Ursaluna" é outro. */
const speciesOf = (nameEn: string) =>
  nameEn
    .replace(/^.*?['’]s /, "")
    .replace(/^Mega /, "")
    .replace(/ ex$/, "")
    .replace(/ [XYZ]$/, "");

/** Mega que é Básico embora o Pokémon comum evolua. Conferido na carta impressa. */
const basicMegas: ReadonlySet<string> = new Set(["Mega Floette ex"]);

/**
 * A TCGdex marca como Básico alguns "ex" que são evolução. Quando outra carta do mesmo Pokémon diz que ele evolui, vale a evolução.
 */
export function stageFixer(cards: readonly Staged[]) {
  const evolved = new Map(
    cards.flatMap(({ nameEn, stage }) => (stage && stage !== "basic" ? [[speciesOf(nameEn), stage] as const] : [])),
  );
  return ({ nameEn, stage }: Staged) =>
    stage === "basic" && !basicMegas.has(nameEn) ? (evolved.get(speciesOf(nameEn)) ?? stage) : stage;
}
