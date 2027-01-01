import type { useSheet } from "./use-sheet";

type SheetHeaderProps = {
  sheet: Pick<ReturnType<typeof useSheet>, "snap" | "setSnap" | "grip">;
  copyButton: React.ReactNode;
  onOptions: () => void;
};

/** Cabeçalho do catálogo no celular: arrasta o painel e tem botões que fazem o mesmo. */
export function SheetHeader({ sheet: { snap, setSnap, grip }, copyButton, onOptions }: SheetHeaderProps) {
  const isClosed = snap === "closed";
  return (
    <div
      {...grip}
      className="relative flex shrink-0 cursor-grab touch-none items-center gap-2 px-3.5 pt-4 pb-2 select-none lg:hidden"
    >
      <button
        type="button"
        aria-label={snap === "full" ? "Diminuir o catálogo" : "Aumentar o catálogo"}
        onClick={() => setSnap(snap === "full" ? "half" : "full")}
        className="absolute inset-x-0 top-0 mx-auto grid h-6 w-24 place-items-center before:h-1.5 before:w-11 before:rounded-full before:bg-control"
      />
      <p className="mr-auto text-lg font-semibold">Adicionar cartas</p>
      {isClosed ? (
        copyButton
      ) : (
        <button type="button" onClick={onOptions} className="btn-secondary px-4">
          Opções
        </button>
      )}
      <button
        type="button"
        aria-expanded={!isClosed}
        onClick={() => setSnap(isClosed ? "half" : "closed")}
        className="btn-secondary px-4"
      >
        {isClosed ? "Abrir" : "Recolher"}
      </button>
    </div>
  );
}
