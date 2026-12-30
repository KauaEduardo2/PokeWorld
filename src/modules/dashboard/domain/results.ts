import type { PeriodTotals } from "@/modules/sales/domain/sale";

/** `month` no formato "2026-12". */
export type MonthTotals = PeriodTotals & { month: string };

/** Os últimos meses até o de hoje, do mais antigo para o atual, como "2026-12". */
export function lastMonths(today: string, count: number) {
  const [year = 0, month = 1] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, index) => new Date(Date.UTC(year, month - count + index, 1)).toISOString().slice(0, 7));
}

/** Variação em porcentagem. Sem base positiva, a comparação não tem sentido. */
export const changePercent = (current: number, previous: number) =>
  previous <= 0 ? null : Math.round(((current - previous) / previous) * 100);

export function describeChange(percent: number | null, previousMonth: string) {
  if (percent === null) return `sem comparação com ${previousMonth}`;
  if (percent === 0) return `igual a ${previousMonth}`;
  return `${Math.abs(percent)}% ${percent > 0 ? "acima" : "abaixo"} de ${previousMonth}`;
}

/** "2026-12" vira "dezembro" ou "Dez". */
export function monthName(month: string, style: "long" | "short" = "long") {
  const name = new Intl.DateTimeFormat("pt-BR", { month: style, timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  return style === "long" ? name : (name[0]?.toUpperCase() ?? "") + name.slice(1, 3);
}
