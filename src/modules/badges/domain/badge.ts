import { pickingProgress, picksOfSale, type SalePick } from "@/modules/sales/domain/picking";
import { bestSellers, isDelivered, netProfit, periodTotals, type Sale } from "@/modules/sales/domain/sale";
import { monthRange } from "@/shared/date";
import { formatCents } from "@/shared/money";

/** De onde sai o progresso. Nada disto é contado à parte: cancelar uma venda diminui o que falta ganhar. */
export type BadgeFacts = {
  sales: readonly Sale[];
  picks: readonly SalePick[];
  /** Cópias no estoque agora. */
  stockCopies: number;
  /** Compras registradas, sem as desfeitas. */
  purchases: number;
  today: string;
};

/** `now` é o que a tela mostra. `best` decide a conquista: o mês ou a sequência que valeu pode já ter passado sem ser notado. */
type Measure = { now: number; best: number };
const same = (value: number): Measure => ({ now: value, best: value });

const deliveredOnly = (sales: readonly Sale[]) =>
  sales.filter((sale): sale is Sale & { deliveredOn: string } => isDelivered(sale) && sale.deliveredOn !== null);
const countDelivered = ({ sales }: BadgeFacts) => same(deliveredOnly(sales).length);

const isFullyPicked = (sale: Sale, picks: readonly SalePick[]) =>
  sale.status === "done" && sale.list !== null && pickingProgress(sale.list, picksOfSale(picks, sale.id)).complete;

/** Entregas seguidas no prazo. Venda sem prazo não conta nem quebra a sequência; no mesmo dia, vale a ordem do número. */
function punctuality({ sales }: BadgeFacts): Measure {
  const withDue = deliveredOnly(sales)
    .filter((sale) => sale.dueOn !== null)
    .toSorted((a, b) => a.deliveredOn.localeCompare(b.deliveredOn) || a.id - b.id);
  let now = 0;
  let best = 0;
  for (const sale of withDue) {
    now = sale.deliveredOn <= sale.dueOn! ? now + 1 : 0;
    best = Math.max(best, now);
  }
  return { now, best };
}

/** Lucro do mês atual e o do melhor mês. Prejuízo aparece como zero. */
function monthlyProfit({ sales, today }: BadgeFacts): Measure {
  const profitIn = (month: string) => Math.max(0, netProfit(periodTotals(sales, ...monthRange(month))));
  const months = new Set(deliveredOnly(sales).map((sale) => sale.deliveredOn.slice(0, 7)));
  return { now: profitIn(today.slice(0, 7)), best: Math.max(0, ...[...months].map(profitIn)) };
}

const goals = { collection: 500, buyer: 10, punctual: 5, variety: 10, profit: 50_000, champion: 50 };

type Rule = {
  name: string;
  how: string;
  achieved: string;
  goal: number;
  money?: true;
  measure: (facts: BadgeFacts) => Measure;
};

/** Na ordem do estojo. A chave vai para o banco: mudar nome ou número não tira insígnia ganha, mas mudar a chave, sim. */
const rules = {
  journey: {
    name: "Primeira Jornada",
    how: "Entregar o 1º deck",
    achieved: "Você entregou o 1º deck.",
    goal: 1,
    measure: countDelivered,
  },
  workshop: {
    name: "Oficina",
    how: "Concluir um deck com todas as cartas separadas",
    achieved: "Você concluiu um deck com todas as cartas separadas.",
    goal: 1,
    measure: ({ sales, picks }) => same(sales.filter((sale) => isFullyPicked(sale, picks)).length),
  },
  collection: {
    name: "Coleção",
    how: `Ter ${goals.collection} cartas no estoque`,
    achieved: `Você tem ${goals.collection} cartas no estoque.`,
    goal: goals.collection,
    measure: ({ stockCopies }) => same(stockCopies),
  },
  buyer: {
    name: "Comprador",
    how: `Registrar ${goals.buyer} compras`,
    achieved: `Você registrou ${goals.buyer} compras.`,
    goal: goals.buyer,
    measure: ({ purchases }) => same(purchases),
  },
  punctual: {
    name: "Pontual",
    how: `Entregar ${goals.punctual} decks seguidos dentro do prazo`,
    achieved: `Você entregou ${goals.punctual} decks seguidos dentro do prazo.`,
    goal: goals.punctual,
    measure: punctuality,
  },
  variety: {
    name: "Variedade",
    how: `Vender ${goals.variety} decks diferentes`,
    achieved: `Você vendeu ${goals.variety} decks diferentes.`,
    goal: goals.variety,
    measure: ({ sales }) => same(bestSellers(sales, "").length),
  },
  profit: {
    name: "Lucro",
    how: `Lucrar ${formatCents(goals.profit)} em um mês`,
    achieved: `Você lucrou ${formatCents(goals.profit)} em um mês.`,
    goal: goals.profit,
    money: true,
    measure: monthlyProfit,
  },
  champion: {
    name: "Campeão",
    how: `Entregar ${goals.champion} decks`,
    achieved: `Você entregou ${goals.champion} decks.`,
    goal: goals.champion,
    measure: countDelivered,
  },
} satisfies Record<string, Rule>;

export type BadgeId = keyof typeof rules;
export type Badge = Rule & { id: BadgeId };
export const badges: readonly Badge[] = Object.entries(rules).map(([id, rule]) => ({ ...rule, id: id as BadgeId }));
export const isBadgeId = (id: string): id is BadgeId => Object.hasOwn(rules, id);

export const earnedBadges = (facts: BadgeFacts): BadgeId[] =>
  badges.filter(({ measure, goal }) => measure(facts).best >= goal).map(({ id }) => id);

/** Quanto já foi feito de cada uma, sem passar do marco. */
export type BadgeProgress = Record<BadgeId, number>;
export const progressOf = (facts: BadgeFacts) =>
  Object.fromEntries(badges.map(({ id, measure, goal }) => [id, Math.min(goal, measure(facts).now)])) as BadgeProgress;

/** "7 de 10". Marco de uma vez só não tem o que contar. */
export function progressText({ goal, money }: Badge, value: number) {
  if (goal === 1) return "Ainda falta";
  return money ? `${formatCents(value)} de ${formatCents(goal)}` : `${value} de ${goal}`;
}

/** A que está mais perto de ser ganha; nenhuma, se nada começou ou o estojo está completo. */
export function nearestBadge(owned: ReadonlySet<BadgeId>, progress: BadgeProgress): Badge | null {
  const started = badges.filter(({ id, goal }) => goal > 1 && !owned.has(id) && progress[id] > 0);
  return started.toSorted((a, b) => progress[b.id] / b.goal - progress[a.id] / a.goal)[0] ?? null;
}
