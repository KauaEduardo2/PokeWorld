import { SelectField } from "@/shared/ui/filters";
import { BackLink } from "@/shared/ui/page";
import { arrangements, type Binder } from "../../domain/binder";
import type { StockTotals } from "../../domain/stock";
import { amountOf } from "./binder-pages";

type BinderHeaderProps = {
  totals: StockTotals;
  order: string;
  sections: Binder["sections"];
  only: Binder["only"];
  onArrange: (order: string) => void;
  onChoose: (section: string) => void;
};

/** Volta ao Estoque, o total, como organizar e que parte mostrar. "Maior custo" não tem partes. */
export function BinderHeader({ totals, order, sections, only, onArrange, onChoose }: BinderHeaderProps) {
  const divided = order !== "custo";
  return (
    <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 px-3.5 pt-2.5 md:flex md:flex-wrap md:items-end md:gap-x-3.5 md:px-7 md:pt-4 md:pb-1.5">
      <div className="col-span-2 flex items-center gap-2 md:mr-auto md:block">
        <BackLink href="/estoque" compact>
          Voltar ao Estoque
        </BackLink>
        <h1 className="text-[22px] leading-tight font-semibold tracking-tight md:text-3xl">Fichário</h1>
        <p className="text-tone tabular-nums transition-colors duration-500 max-md:ml-auto max-md:text-sm">
          {totals.copies > 0 ? amountOf(totals.copies, totals.kinds) : "Nenhuma carta"}
        </p>
      </div>
      {sections.length > 0 && (
        <>
          <SelectField
            label="Organizar por"
            value={order}
            options={arrangements}
            onChange={onArrange}
            className={`md:w-48 ${divided ? "" : "max-md:col-span-2"}`}
          />
          {divided && (
            <SelectField
              label="Mostrar"
              value={only?.name ?? ""}
              options={[
                ["", order === "tipo" ? "Todos os tipos" : "Todas as expansões"],
                ...sections.map(({ name }) => [name, name] as const),
              ]}
              onChange={onChoose}
              short
              className="min-w-0 md:w-72"
            />
          )}
        </>
      )}
    </div>
  );
}
