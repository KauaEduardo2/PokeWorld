import { useEffect, useRef, useState } from "react";
import type { Card } from "@/modules/catalog/domain/card";
import { HoloCard } from "@/modules/catalog/ui/holo-card";
import type { AddBlock } from "@/modules/decks/domain/deck-rules";
import { readDeckList, type ImportedLine } from "@/modules/decks/domain/import-list";
import { ListField } from "@/modules/decks/ui/list-import";
import { useWorkspace } from "@/modules/workspace/store";
import { Dialog } from "@/shared/ui/dialog";
import { SelectField } from "@/shared/ui/filters";
import { orders, type LibraryFilters } from "../domain/builder";
import { blockTexts, QuantityStep } from "./quantity-step";
import type { Message } from "./use-message";

const titleClass = "text-2xl font-semibold tracking-tight";

/** `message`: o aviso da página fica atrás da janela, então ele se repete aqui. */
type ZoomDialogProps = { card: Card; message: Message; quantity: number; block: AddBlock | null; onChange: (card: Card, by: 1 | -1) => void; onClose: () => void };

export function ZoomDialog({ card, message, quantity, block, onChange, onClose }: ZoomDialogProps) {
  return (
    <Dialog label={card.name} onClose={onClose}>
      <div className="grid gap-7 sm:grid-cols-2">
        <div className="mx-auto w-full max-w-64 [perspective:900px] sm:max-w-80">
          <HoloCard card={card} />
        </div>
        <div className="flex flex-col items-start">
          <h2 className={titleClass}>{card.name}</h2>
          {card.nameEn !== card.name && <p className="text-ink-soft">{card.nameEn}</p>}
          <p className="text-ink-soft">
            {card.set}, {card.setCode} {card.number}
          </p>
          <div className="mt-5">
            <QuantityStep card={card} quantity={quantity} block={block} onAdd={() => onChange(card, 1)} onRemove={() => onChange(card, -1)} large />
          </div>
          {block && <p className="mt-3 text-ink-soft">{blockTexts[block]}.</p>}
          <p role="status" className={message.loud ? "mt-3 font-semibold" : "sr-only"}>
            {message.text}
          </p>
          <button type="button" onClick={onClose} className="btn-secondary mt-6 sm:mt-auto">
            Fechar
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/** Vai direto ao deck, sem conferência: linha sem carta certa aparece lá, como pendência. */
export function ImportDialog({ replaces, onOpen, onClose }: { replaces: boolean; onOpen: (lines: readonly ImportedLine[]) => void; onClose: () => void }) {
  const { listIndex, marks } = useWorkspace();
  const [text, setText] = useState("");
  const { lines } = readDeckList(text, listIndex, marks);
  return (
    <Dialog label="Importar lista" onClose={onClose}>
      <h2 className={titleClass}>Importar lista</h2>
      <p className="mt-1 mb-5 text-ink-soft">
        {replaces ? "A lista substitui o deck atual. " : ""}Cada carta entra na versão mais simples.
      </p>
      <ListField value={text} onChange={setText} />
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" disabled={lines.length === 0} onClick={() => onOpen(lines)} className="btn-primary disabled:cursor-not-allowed">
          Abrir no Deck Builder
        </button>
        <button type="button" onClick={onClose} className="btn-secondary">
          Cancelar
        </button>
      </div>
    </Dialog>
  );
}

export function ResetDialog({ size, onReset, onClose }: { size: number; onReset: () => void; onClose: () => void }) {
  return (
    <Dialog label="Começar um deck novo" onClose={onClose}>
      <h2 className={titleClass}>Começar um deck novo?</h2>
      <p className="mt-2 text-ink-soft">{size === 0 ? "As linhas sem carta saem da tela." : `${size === 1 ? "A carta do deck atual sai" : `As ${size} cartas do deck atual saem`} da tela. Para guardá-lo, copie a lista antes.`}</p>
      <div className="mt-7 flex flex-wrap gap-2">
        <button type="button" onClick={onClose} className="btn-primary">
          Continuar editando
        </button>
        <button type="button" onClick={onReset} className="btn-secondary text-danger">
          Começar do zero
        </button>
      </div>
    </Dialog>
  );
}

/** Para quando o navegador não deixa copiar sozinho. */
export function CopyDialog({ text, onClose }: { text: string; onClose: () => void }) {
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.select(), []);
  return (
    <Dialog label="Copiar lista" onClose={onClose}>
      <h2 className={titleClass}>Copiar lista</h2>
      <p className="mt-1 mb-4 text-ink-soft">O navegador não deixou copiar sozinho. O texto já está selecionado: use Ctrl+C ou o menu de copiar.</p>
      <textarea ref={field} aria-label="Lista do deck" readOnly value={text} rows={10} className="field w-full py-3" />
      <button type="button" onClick={onClose} className="btn-secondary mt-4">
        Fechar
      </button>
    </Dialog>
  );
}

type OptionsDialogProps = {
  filters: LibraryFilters;
  sets: readonly (readonly [string, string])[];
  onFilter: (changes: Partial<LibraryFilters>) => void;
  onClose: () => void;
  children: React.ReactNode;
};

/** No celular, o que não cabe no painel do catálogo. */
export function OptionsDialog({ filters, sets, onFilter, onClose, children }: OptionsDialogProps) {
  return (
    <Dialog label="Opções" onClose={onClose}>
      <h2 className={titleClass}>Opções</h2>
      <div className="mt-4 grid gap-4">
        <SelectField className="w-full" label="Expansão" value={filters.set} options={sets} onChange={(set) => onFilter({ set })} />
        <SelectField className="w-full" label="Ordem" value={filters.order} options={orders} onChange={(order) => onFilter({ order: order as LibraryFilters["order"] })} />
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {children}
        <button type="button" onClick={onClose} className="btn-secondary">
          Fechar
        </button>
      </div>
    </Dialog>
  );
}
