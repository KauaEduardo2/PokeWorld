"use client";

import { useId, useMemo, useRef } from "react";
import { CardImage } from "@/modules/catalog/ui/card-image";
import { useWorkspace } from "@/modules/workspace/store";
import { FormField } from "@/shared/ui/form-field";
import { DECK_SIZE, MAX_LIST_LENGTH, type DeckList } from "../domain/deck";
import { buildImport, readDeckList, type ImportedLine } from "../domain/import-list";

const deckTexts = {
  label: "Lista do deck",
  hint: "Cole a lista exportada do Pokémon TCG Live. Para corrigir uma linha, mude o texto.",
  sample: `Pokémon: 3
4 Dreepy TWM 128
4 Drakloak TWM 129
3 Dragapult ex TWM 130

Trainer: 2
4 Ultra Ball MEG 131
3 Boss's Orders PAL 172

Energy: 1
4 Basic {P} Energy MEE 5

Total Cards: 22`,
};

const looseTexts: typeof deckTexts = {
  label: "Lista de cartas",
  hint: "Uma carta por linha: nome, sigla e número. A quantidade é opcional.",
  sample: `2 Dragapult ex TWM 200
Dreepy TWM 128
Ultra Ball MEG 131`,
};

type ListFieldProps = {
  value: string;
  onChange: (text: string) => void;
  loose?: boolean;
  texts?: { label: string; hint: string };
  ref?: React.Ref<HTMLTextAreaElement>;
};

/** Só o campo de texto, sem a conferência. */
export function ListField({
  value,
  onChange,
  loose = false,
  texts = loose ? looseTexts : deckTexts,
  ref,
}: ListFieldProps) {
  return (
    <FormField label={texts.label} hint={texts.hint}>
      {(props) => (
        <textarea
          {...props}
          ref={ref}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={8}
          maxLength={MAX_LIST_LENGTH}
          spellCheck={false}
          className="field w-full py-3"
        />
      )}
    </FormField>
  );
}

/**
 * Campo para colar a lista, com a conferência embaixo. A leitura acompanha o texto; em caso de dúvida, a pessoa escolhe a carta.
 * `loose`: cartas avulsas, e não um deck. Só mostra as linhas que dependem da pessoa.
 */
export function ListImport({
  list,
  onChange,
  loose = false,
}: {
  list: DeckList;
  onChange: (list: DeckList) => void;
  loose?: boolean;
}) {
  const { listIndex, marks } = useWorkspace();
  const reading = useMemo(
    () => readDeckList(list.text, listIndex, marks, { loose }),
    [list.text, listIndex, marks, loose],
  );
  const field = useRef<HTMLTextAreaElement>(null);
  const rows = loose ? reading.lines.filter((line) => line.cardId === null || line.options.length > 0) : reading.lines;
  const pending = buildImport(reading.lines, list.choices).pendingLines.length;

  function update(text: string, choices: DeckList["choices"]) {
    const { lines } = readDeckList(text, listIndex, marks, { loose });
    // Só guarda escolhas de linhas presentes: a de uma lista apagada não pode valer para a próxima.
    const kept = Object.fromEntries(Object.entries(choices).filter(([raw]) => lines.some((line) => line.raw === raw)));
    onChange({ text, choices: kept, ...buildImport(lines, kept) });
  }

  return (
    <div>
      <ListField ref={field} value={list.text} onChange={(text) => update(text, list.choices)} loose={loose} />
      {!list.text && (
        <button
          type="button"
          className="btn-secondary mt-3"
          onClick={() => {
            update((loose ? looseTexts : deckTexts).sample, {});
            field.current?.focus(); // este botão some com o texto preenchido
          }}
        >
          Usar um exemplo
        </button>
      )}

      <div role="status">
        {reading.lines.length > 0 && (
          <p className="mt-5 text-lg">
            <strong className="font-semibold">
              {reading.size === 1 ? "1 carta lida." : `${reading.size} cartas lidas.`}
            </strong>{" "}
            {pending === 0
              ? "Todas definidas."
              : pending === 1
                ? "1 linha precisa de você."
                : `${pending} linhas precisam de você.`}
          </p>
        )}
      </div>
      {reading.lines.length > 0 && (
        <>
          {!reading.sizeMatches && (
            <p className="panel-warning mt-3">
              {reading.declaredTotal === null
                ? `O deck deveria ter ${DECK_SIZE} cartas.`
                : `A lista diz ter ${reading.declaredTotal} cartas, mas li ${reading.size}.`}
            </p>
          )}
          {rows.length > 0 && (
            <ul className="mt-5 divide-y divide-line border-y border-line" aria-label="Cartas da lista">
              {rows.map((line) => (
                <ImportedRow
                  key={line.line}
                  line={line}
                  choice={list.choices[line.raw]}
                  onChoose={(cardId) => update(list.text, { ...list.choices, [line.raw]: cardId })}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** Uma linha lida, com as impressões para escolher quando há dúvida. */
export function ImportedRow({
  line,
  choice,
  onChoose,
}: {
  line: ImportedLine;
  choice: string | undefined;
  onChoose: (cardId: string) => void;
}) {
  const { cardIndex } = useWorkspace();
  const group = useId();
  const chosen = choice && line.options.includes(choice) ? choice : null;
  const selected = chosen ?? line.cardId;
  const card = cardIndex.get(selected ?? "");

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <span className="w-9 shrink-0">{card && <CardImage card={card} />}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{card ? `${line.quantity} ${card.name}` : line.raw}</p>
          {card && <p className="text-sm text-ink-soft">{line.raw}</p>}
          {/* O aviso da troca deixa de valer quando a pessoa escolhe outra. */}
          {line.reason && !(chosen && line.cardId) && (
            <p className={`text-sm ${card ? "text-ink-soft" : "text-danger"}`}>{line.reason}</p>
          )}
        </div>
        <p className={`text-sm font-semibold ${card ? "text-gain" : "text-danger"}`}>
          {!card ? "Pendente" : chosen ? "Escolhida" : line.options.length > 0 ? "Trocada" : "Confere"}
        </p>
      </div>
      {/* Linha aceita só mostra o seletor quando há outra impressão para escolher. */}
      {line.options.length > (line.cardId ? 1 : 0) && (
        <fieldset className="mt-3 pl-12">
          <legend className="sr-only">Impressão para {line.raw}</legend>
          <div className="flex flex-wrap gap-3">
            {line.options.map((id) => {
              const option = cardIndex.get(id);
              if (!option) return null;
              return (
                <label
                  key={id}
                  className="w-24 cursor-pointer rounded-xl p-1.5 text-center text-sm outline-2 outline-transparent transition-[outline-color] has-checked:outline-ink has-focus-visible:outline-tone"
                >
                  <input
                    type="radio"
                    name={group}
                    checked={selected === id}
                    onChange={() => onChoose(id)}
                    className="sr-only"
                  />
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
