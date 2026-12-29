"use client";

import { useId } from "react";

export function SearchField({ label, defaultValue, onChange }: { label: string; defaultValue: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="w-full sm:w-72">
      <label htmlFor={id} className="mb-1 block text-sm text-ink-soft">
        {label}
      </label>
      <input id={id} type="search" defaultValue={defaultValue} onChange={(event) => onChange(event.target.value)} className="field w-full" />
    </div>
  );
}

type SelectFieldProps = {
  label: string;
  value: string;
  options: readonly (readonly [value: string, label: string])[];
  onChange: (value: string) => void;
  className?: string;
};

export function SelectField({ label, value, options, onChange, className = "min-w-36 flex-1 sm:flex-none" }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm text-ink-soft">
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="field w-full">
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Quantidade encontrada, anunciada a leitores de tela quando muda. */
export function ResultCount({ count, one, many, onClear }: { count: number; one: string; many: string; onClear?: () => void }) {
  return (
    <div className="flex min-h-11 items-center gap-4 text-sm text-ink-soft">
      <p role="status">{count === 1 ? `1 ${one}` : `${count} ${many}`}</p>
      {onClear && (
        <button type="button" onClick={onClear} className="text-link min-h-11">
          Limpar filtros
        </button>
      )}
    </div>
  );
}
