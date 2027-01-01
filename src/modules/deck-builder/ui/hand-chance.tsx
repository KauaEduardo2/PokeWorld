import { MAX_PARTS, type Opening } from "@/modules/decks/domain/opening-hand";
import { describeChance } from "../domain/hand-texts";

/** A chance é do deck, não da mão: não muda entre uma e outra. No celular, fica ao lado da sétima carta quando cabe. */
export function HandChance({ opening }: { opening: Opening }) {
  const { value, text, odds, notes } = describeChance(opening);
  return (
    <section
      className={`text-sm sm:order-2 sm:col-span-full sm:border-t sm:border-line sm:pt-4.5 lg:col-span-4 lg:col-start-1 lg:text-base ${notes.length > 0 ? "order-1 col-span-full" : "col-span-2 pl-1.5 sm:pl-0"}`}
    >
      <h3 className="leading-tight font-semibold">Chance de sair sem Básico</h3>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="text-3xl font-semibold tracking-tight text-tone tabular-nums lg:text-[40px] lg:leading-tight">
          {value}
        </p>
        {odds && odds.of <= MAX_PARTS && <MiniHands {...odds} />}
      </div>
      {text && <p className="text-ink-soft">{text}</p>}
      {notes.map((note) => (
        <p key={note} className="mt-1.5 max-w-[60ch] text-ink-soft">
          {note}
        </p>
      ))}
    </section>
  );
}

/** A frase em cartinhas: as riscadas são as mãos sem Básico. */
const MiniHands = ({ hands, of }: { hands: number; of: number }) => (
  <svg aria-hidden="true" viewBox={`0 0 ${of * 21 - 4} 24`} className="h-4.5 text-tone lg:h-6">
    {Array.from({ length: of }, (_, place) =>
      place < hands ? (
        <g key={place} fill="#fff" stroke="currentColor" strokeWidth="2">
          <rect x={place * 21 + 1} y="1" width="15" height="22" rx="2" />
          <path d={`M${place * 21 + 2} 22l13-20`} />
        </g>
      ) : (
        <rect key={place} x={place * 21} width="17" height="24" rx="3" className="fill-hill" />
      ),
    )}
  </svg>
);
