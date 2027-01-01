const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" });
  return (day: string) => formatter.format(new Date(`${day}T00:00:00Z`));
};

const saoPauloDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
/** O dia de hoje para o negócio, no fuso de São Paulo. */
export const businessDay = (now = new Date()) => saoPauloDay.format(now);

const saoPauloTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  hour: "2-digit",
  minute: "2-digit",
});
export const formatTime = (moment: Date) => saoPauloTime.format(moment);

/** Colunas DATE chegam do banco como meia-noite em UTC. */
export const toDay = (date: Date) => date.toISOString().slice(0, 10);
export const dayToDate = (day: string) => new Date(`${day}T00:00:00Z`);

export const previousDay = (day: string) => toDay(new Date(dayToDate(day).getTime() - 86_400_000));

/** Datas de negócio são dias, no formato "2026-12-28", sem horário nem fuso. */
/** Os últimos meses até o de hoje, do mais antigo para o atual, como "2026-12". */
export function lastMonths(today: string, count: number) {
  const [year = 0, month = 1] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(year, month - count + index, 1)).toISOString().slice(0, 7),
  );
}

/** Primeiro e último dia de um mês, para comparar com dias. O dia 31 serve de teto em qualquer mês. */
export const monthRange = (month: string): [from: string, to: string] => [`${month}-01`, `${month}-31`];

export const formatMonth = format({ month: "long", year: "numeric" });
export const formatDay = format({ day: "2-digit", month: "short", year: "numeric" });
export const formatShortDay = format({ day: "2-digit", month: "short" });
