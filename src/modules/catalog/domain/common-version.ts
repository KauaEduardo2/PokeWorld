type Print = { id: string; setId: string; number: string; setTotal: number | null; gameplayKey: string | null; active: boolean };

/** Numerada dentro do total impresso, como 130/167. Full arts passam dele (200/167), e promocionais não têm total. */
export const isCommonPrint = ({ number, setTotal }: Pick<Print, "number" | "setTotal">) => setTotal !== null && /^\d+$/.test(number) && Number(number) <= setTotal;

/**
 * Para cada impressão especial, a comum da mesma carta: a da mesma expansão ou, sem ela, a mais nova.
 * Recebe as cartas das expansões mais novas para as mais antigas. Especial sem comum em uso fica de fora.
 */
export function findCommonVersions(prints: readonly Print[]): Map<string, string> {
  const commons = Map.groupBy(prints.filter((print) => print.active && print.gameplayKey !== null && isCommonPrint(print)), (print) => print.gameplayKey);
  const found = new Map<string, string>();
  for (const print of prints) {
    // Sem o total da expansão ainda não dá para saber se é especial.
    if (print.setTotal === null || isCommonPrint(print)) continue;
    const options = commons.get(print.gameplayKey) ?? [];
    const common = options.find((option) => option.setId === print.setId) ?? options[0];
    if (common) found.set(print.id, common.id);
  }
  return found;
}
