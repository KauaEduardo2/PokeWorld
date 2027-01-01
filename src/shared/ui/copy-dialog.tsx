import { useEffect, useRef } from "react";
import { Dialog } from "./dialog";

/** Para quando o navegador não deixa copiar sozinho. `label` diz de que é a lista. */
export function CopyDialog({ label, text, onClose }: { label: string; text: string; onClose: () => void }) {
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.select(), []);
  return (
    <Dialog label="Copiar lista" onClose={onClose}>
      <h2 className="text-2xl font-semibold tracking-tight">Copiar lista</h2>
      <p className="mt-1 mb-4 text-ink-soft">
        O navegador não deixou copiar sozinho. O texto já está selecionado: use Ctrl+C ou o menu de copiar.
      </p>
      <textarea ref={field} aria-label={label} readOnly value={text} rows={10} className="field w-full py-3" />
      <button type="button" onClick={onClose} className="btn-secondary mt-4">
        Fechar
      </button>
    </Dialog>
  );
}
