import { categories, categoryLabels } from "../domain/card";

export const tabClass =
  "min-h-11 cursor-pointer rounded-full px-3.5 font-medium whitespace-nowrap text-ink-soft transition-colors hover:text-ink aria-pressed:bg-ink aria-pressed:text-white";

const tabs = [["", "Todas"], ...categories.map((key) => [key, categoryLabels[key]] as const)] as const;

type CategoryTabsProps = {
  label: string;
  value: string;
  onChange: (category: (typeof tabs)[number][0]) => void;
  className?: string;
};

/** Todas, Pokémon, Treinador ou Energia. */
export function CategoryTabs({ label, value, onChange, className = "" }: CategoryTabsProps) {
  return (
    <div role="group" aria-label={label} className={`flex gap-1 ${className}`}>
      {tabs.map(([key, name]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} className={tabClass}>
          {name}
        </button>
      ))}
    </div>
  );
}
