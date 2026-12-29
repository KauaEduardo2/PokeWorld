"use client";

import { useState } from "react";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { useExample } from "@/modules/example/store";
import { FormField } from "@/shared/ui/form-field";
import { BackLink, PageHeader, pageClass } from "@/shared/ui/page";
import { buildImport, readDeckList, type ImportedLine } from "../domain/import-list";
import { DeckEditor, type DeckDraft } from "./deck-editor";

const sample = `Pokémon: 3
4 Dreepy TWM 128
4 Drakloak TWM 129
3 Dragapult ex TWM 130

Trainer: 2
4 Ultra Ball MEG 131
3 Boss's Orders PAL 172

Energy: 1
4 Basic {P} Energy MEE 5

Total Cards: 22`;

export function ImportView() {
  const { cards, marks } = useExample();
  const [text, setText] = useState("");
  const [readText, setReadText] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<number, string>>({});
  /** A chave muda quando a leitura muda; igual, o editor mantém o que já foi preenchido. */
  const [review, setReview] = useState<{ key: string; draft: DeckDraft } | null>(null);
  const [reviewing, setReviewing] = useState(false);

  const reading = readText === null ? null : readDeckList(readText, cards, marks);
  const result = reading && buildImport(reading.lines, choices);

  return (
    <>
      {review && (
        <section className={pageClass} hidden={!reviewing}>
          <button type="button" onClick={() => setReviewing(false)} className="text-link mb-3 min-h-11 text-ink-soft">
            Voltar à lista
          </button>
          <PageHeader title="Conferir e salvar" />
          <DeckEditor key={review.key} draft={review.draft} />
        </section>
      )}
      <section className={pageClass} hidden={reviewing}>
        <BackLink href="/decks">Todos os decks</BackLink>
        <PageHeader title="Importar lista" description="Cole a lista exportada do Pokémon TCG Live. Quando houver dúvida sobre uma carta, você escolhe." />
        <div className="grid gap-10 lg:grid-cols-[380px_minmax(0,1fr)]">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setChoices({});
              setReadText(text);
            }}
          >
            <FormField label="Lista">
              {(props) => <textarea {...props} value={text} onChange={(event) => setText(event.target.value)} rows={16} spellCheck={false} className="field w-full py-3" />}
            </FormField>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="submit" className="btn-primary" disabled={!text.trim()}>
                Ler lista
              </button>
              <button type="button" className="btn-secondary" onClick={() => setText(sample)}>
                Usar um exemplo
              </button>
            </div>
          </form>

          {reading && result && (
            <div>
              <p role="status" className="text-lg">
                <strong className="font-semibold">{reading.size} cartas lidas.</strong>{" "}
                {result.pendingLines.length === 0
                  ? "Todas definidas."
                  : `${result.pendingLines.length === 1 ? "1 linha precisa" : `${result.pendingLines.length} linhas precisam`} de você.`}
              </p>
              {!reading.sizeMatches && (
                <p className="panel-warning mt-3">
                  {reading.declaredTotal === null ? "O deck deveria ter 60 cartas." : `A lista diz ter ${reading.declaredTotal} cartas, mas li ${reading.size}.`}
                </p>
              )}
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {reading.lines.map((line) => (
                  <ImportedRow key={line.line} line={line} choice={choices[line.line]} onChoose={(cardId) => setChoices((current) => ({ ...current, [line.line]: cardId }))} />
                ))}
              </ul>
              <button
                type="button"
                className="btn-primary mt-6"
                disabled={result.cards.length === 0}
                onClick={() => {
                  const draft = { ...result, originalList: readText };
                  setReview({ key: JSON.stringify(draft), draft });
                  setReviewing(true);
                }}
              >
                Continuar
              </button>
              {result.pendingLines.length > 0 && result.cards.length > 0 && (
                <p className="mt-2 text-sm text-ink-soft">Dá para continuar assim: as linhas pendentes ficam guardadas no deck.</p>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function ImportedRow({ line, choice, onChoose }: { line: ImportedLine; choice: string | undefined; onChoose: (cardId: string) => void }) {
  const { cardIndex } = useExample();
  const card = cardIndex.get(line.cardId ?? choice ?? "");

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <span className="w-9 shrink-0">{card && <CardImage card={card} />}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{card ? `${line.quantity} ${card.name}` : line.raw}</p>
          <p className="text-sm text-ink-soft">{card ? line.raw : ""}</p>
          {line.reason && <p className={`text-sm ${card ? "text-ink-soft" : "text-danger"}`}>{line.reason}</p>}
        </div>
        <p className={`text-sm font-semibold ${card ? "text-gain" : "text-danger"}`}>{card ? (line.cardId ? "Confere" : "Escolhida") : "Pendente"}</p>
      </div>
      {line.options.length > 0 && (
        <fieldset className="mt-3 pl-12">
          <legend className="sr-only">Impressão para {line.raw}</legend>
          <div className="flex flex-wrap gap-3">
            {line.options.map((id) => {
              const option = cardIndex.get(id);
              if (!option) return null;
              return (
                <label key={id} className="w-24 cursor-pointer rounded-xl p-1.5 text-center text-sm outline-2 outline-transparent transition-[outline-color] has-checked:outline-ink has-focus-visible:outline-tone">
                  <input type="radio" name={`line-${line.line}`} checked={choice === id} onChange={() => onChoose(id)} className="sr-only" />
                  <CardImage card={option} />
                  <span className="mt-1 block">
                    <span className="sr-only">{option.name} </span>
                    {option.setCode} {option.number}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
    </li>
  );
}
