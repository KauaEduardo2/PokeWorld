import Link from "next/link";

const tab =
  "flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full px-2.5 font-semibold whitespace-nowrap text-neutral-ink transition-colors aria-[current]:bg-white aria-[current]:text-ink aria-[current]:shadow-sm aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-sm sm:px-5";
/** No celular as três abas só cabem em uma linha com o nome curto. */
const adding = (
  <>
    Adicionar<span className="max-sm:sr-only">&nbsp;cartas</span>
  </>
);
const modes = [
  ["", "Meu estoque"],
  ["adicionar", adding],
] as const;

type StockTabsProps = {
  /** Vazio na lista de compras, que é outra página. */
  stock?: { mode: string; onChange: (mode: (typeof modes)[number][0]) => void };
};

/** As três partes do Estoque. Dentro dele, as duas primeiras trocam sem sair da página. */
export function StockTabs({ stock }: StockTabsProps) {
  return (
    <div role="group" aria-label="O que mostrar" className="my-5 flex rounded-full bg-neutral-soft p-1 sm:w-max">
      {modes.map(([mode, label]) =>
        stock ? (
          <button
            key={mode}
            type="button"
            aria-pressed={stock.mode === mode}
            onClick={() => stock.onChange(mode)}
            className={tab}
          >
            {label}
          </button>
        ) : (
          <Link key={mode} href={mode ? `/estoque?modo=${mode}` : "/estoque"} className={tab}>
            {label}
          </Link>
        ),
      )}
      <Link href="/estoque/compras" aria-current={stock ? undefined : "page"} className={tab}>
        Comprar
      </Link>
    </div>
  );
}
