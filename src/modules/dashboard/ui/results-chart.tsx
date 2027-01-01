"use client";

import { useState } from "react";
import { formatCents } from "@/shared/money";
import { netProfit } from "@/modules/sales/domain/sale";
import { monthName, type MonthTotals } from "../domain/results";

const HEIGHT = 220;
const BASE = 190;
const LEFT = 44;
const RIGHT = 76;

/** Menor teto "redondo" (em reais) acima do maior valor. */
function niceCeiling(cents: number) {
  const top = Math.max(cents, 10000); // sem vendas, o gráfico ainda precisa de altura
  const step = 10 ** Math.floor(Math.log10(top));
  return Math.ceil(top / step) * step;
}

export function ResultsChart({ months }: { months: MonthTotals[] }) {
  const [active, setActive] = useState(months.length - 1);
  const current = months[active];
  if (!current) return null;

  return (
    <div>
      <p className="mb-3 text-sm text-ink-soft">
        <span className="font-semibold text-ink">{monthName(current.month, "short")}</span>:{" "}
        {formatCents(current.revenueCents)} faturados, {formatCents(netProfit(current))} de lucro
      </p>
      <Plot months={months} active={active} onHover={setActive} width={340} className="md:hidden" />
      <Plot months={months} active={active} onHover={setActive} width={640} className="hidden md:block" />
      <table className="sr-only">
        <caption>Faturamento e lucro por mês</caption>
        <thead>
          <tr>
            <th scope="col">Mês</th>
            <th scope="col">Faturamento</th>
            <th scope="col">Lucro</th>
          </tr>
        </thead>
        <tbody>
          {months.map((totals) => (
            <tr key={totals.month}>
              <th scope="row">{monthName(totals.month)}</th>
              <td>{formatCents(totals.revenueCents)}</td>
              <td>{formatCents(netProfit(totals))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type PlotProps = {
  months: MonthTotals[];
  active: number;
  onHover: (index: number) => void;
  width: number;
  className: string;
};

function Plot({ months, active, onHover, width, className }: PlotProps) {
  const profits = months.map(netProfit);
  const ceiling = niceCeiling(Math.max(...months.map((totals) => totals.revenueCents)));
  const floor = Math.min(0, ...profits);
  const gap = (width - LEFT - RIGHT) / Math.max(months.length - 1, 1);
  const x = (index: number) => LEFT + index * gap;
  const y = (cents: number) => BASE - ((cents - floor) / (ceiling - floor)) * 170;
  const line = (values: number[]) =>
    values.map((value, index) => `${index ? "L" : "M"}${x(index)} ${y(value)}`).join("");
  const last = months.length - 1;
  const series = [
    { label: "Faturado", values: months.map((totals) => totals.revenueCents), color: "text-[#6b7280]" },
    { label: "Lucro", values: profits, color: "text-tone transition-colors duration-500" },
  ];

  return (
    <svg viewBox={`0 0 ${width} ${HEIGHT}`} className={`w-full text-xs ${className}`} aria-hidden="true">
      {[0, ceiling / 2, ceiling].map((tick) => (
        <g key={tick}>
          <line x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} className="stroke-line" />
          <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" className="fill-ink-soft">
            {(tick / 100).toLocaleString("pt-BR")}
          </text>
        </g>
      ))}
      <line x1={x(active)} x2={x(active)} y1={y(ceiling)} y2={BASE} stroke="#aeb4bf" />
      {series.map(({ label, values, color }) => (
        <g key={label} className={color}>
          <path d={line(values)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <circle
            cx={x(active)}
            cy={y(values[active] ?? 0)}
            r="4.5"
            fill="currentColor"
            stroke="#fcfcfd"
            strokeWidth="2"
          />
          <text x={x(last) + 10} y={y(values[last] ?? 0) + 4} className="fill-ink">
            {label}
          </text>
        </g>
      ))}
      {months.map((totals, index) => (
        <g key={totals.month}>
          <text
            x={x(index)}
            y="212"
            textAnchor="middle"
            className={index === active ? "fill-ink font-semibold" : "fill-ink-soft"}
          >
            {monthName(totals.month, "short")}
          </text>
          <rect
            x={x(index) - gap / 2}
            width={gap}
            height={HEIGHT}
            fill="transparent"
            onPointerEnter={() => onHover(index)}
            onPointerDown={() => onHover(index)}
          />
        </g>
      ))}
    </svg>
  );
}
