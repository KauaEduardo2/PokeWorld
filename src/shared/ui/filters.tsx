"use client";

import { useId, useRef } from "react";
import { Select } from "./select";

export function SearchField({
  label,
  defaultValue,
  onChange,
}: {
  label: string;
  defaultValue: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="w-full sm:w-72">
      <label htmlFor={id} className="mb-1 block text-sm text-ink-soft">
        {label}
      </label>
      <input
        id={id}
        type="search"
        defaultValue={defaultValue}
        onChange={(event) => onChange(event.target.value)}
        className="field w-full"
      />
    </div>
  );
}

type SelectFieldProps = {
  label: string;
  value: string;
  options: readonly (readonly [value: string, label: string])[];
  onChange: (value: string) => void;
  className?: string;
  short?: boolean;
};

export function SelectField({
  label,
  value,
  options,
  onChange,
  className = "min-w-41 flex-1 sm:flex-none",
  short,
}: SelectFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm text-ink-soft">
        {label}
      </label>
      <Select id={id} value={value} options={options} onChange={onChange} short={short} />
    </div>
  );
}

/** Quantidade encontrada, anunciada a leitores de tela quando muda. */
export function ResultCount({
  count,
  one,
  many,
  onClear,
}: {
  count: number;
  one: string;
  many: string;
  onClear?: () => void;
}) {
  const message = useRef<HTMLParagraphElement>(null);

  /** O botão some ao limpar; a contagem é um lugar estável para o foco. */
  function clear() {
    message.current?.focus();
    onClear?.();
  }

  return (
    <div className="flex min-h-11 items-center gap-4 text-sm text-ink-soft">
      <p ref={message} role="status" tabIndex={-1}>
        {count === 1 ? `1 ${one}` : `${count.toLocaleString("pt-BR")} ${many}`}
      </p>
      {onClear && (
        <button type="button" onClick={clear} className="text-link min-h-11">
          Limpar filtros
        </button>
      )}
    </div>
  );
}
