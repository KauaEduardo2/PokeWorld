const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" });
  return (day: string) => formatter.format(new Date(`${day}T00:00:00Z`));
};

const saoPauloDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
/** O dia de hoje para o negócio, no fuso de São Paulo. */
export const businessDay = (now = new Date()) => saoPauloDay.format(now);

/** Colunas DATE chegam do banco como meia-noite em UTC. */
export const toDay = (date: Date) => date.toISOString().slice(0, 10);
export const dayToDate = (day: string) => new Date(`${day}T00:00:00Z`);

/** Datas de negócio são dias, no formato "2026-12-28", sem horário nem fuso. */
export const formatDay = format({ day: "2-digit", month: "short", year: "numeric" });
export const formatShortDay = format({ day: "2-digit", month: "short" });
