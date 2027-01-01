type SelectProps = Omit<
  React.ComponentProps<"select">,
  "value" | "onChange" | "children" | "className" | "multiple" | "size"
> & {
  value: string;
  options: readonly (readonly [value: string, label: string])[];
  onChange: (value: string) => void;
  /** Para listas longas: mostra cinco opções e rola a partir daí. */
  short?: boolean;
};

/**
 * Único dropdown do sistema; o lint recusa `<select>` fora daqui. Ocupa a largura de quem o contém.
 * Em filtros, use `SelectField`; em formulários, passe-o como campo de `FormField`.
 */
export function Select({ options, onChange, short, ...props }: SelectProps) {
  const longest = options.reduce((longer, [, label]) => (label.length > longer.length ? label : longer), "");
  return (
    <div className="relative">
      <select
        {...props}
        data-short={short}
        onChange={(event) => onChange(event.target.value)}
        className="field select w-full"
      >
        {options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {/* Com a lista estilizada, o campo mede só a opção escolhida; isto reserva a largura da maior, para ele não mudar de tamanho. */}
      <span
        aria-hidden="true"
        data-label={longest}
        className="invisible block h-0 overflow-hidden pr-9 pl-4 whitespace-nowrap before:content-[attr(data-label)]"
      />
      {/* A seta do navegador fica colada na borda e não aceita espaçamento. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute top-[15px] right-3.5 size-3.5 text-ink-soft"
      >
        <path d="m4 6 4 4 4-4" />
      </svg>
    </div>
  );
}
