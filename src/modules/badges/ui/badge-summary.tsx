import Link from "next/link";
import { badges } from "../domain/badge";
import type { Award } from "../server/badges";
import { BadgeArt } from "./badge-art";

/** Resumo do estojo no Painel. O texto diz quantas; a página do estojo diz quais. */
export function BadgeSummary({ awards }: { awards: readonly Award[] }) {
  const owned = new Set(awards.map(({ id }) => id));
  return (
    <section className="border-t border-line px-3 py-6 md:px-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          Insígnias: {owned.size} de {badges.length}
        </h2>
        <Link href="/insignias" className="text-link flex min-h-11 items-center text-tone">
          Ver estojo
        </Link>
      </div>
      <div className="mt-2 grid max-w-xl grid-cols-8 gap-1.5 md:gap-3">
        {badges.map(({ id }) => (
          <BadgeArt key={id} id={id} look={owned.has(id) ? "pin" : "ghost"} className="w-full max-w-13" />
        ))}
      </div>
    </section>
  );
}
