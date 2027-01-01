import { formatDay } from "@/shared/date";
import { BackLink, pageClass } from "@/shared/ui/page";
import { Scene } from "@/shared/ui/scene";
import { GOLD } from "@/shared/ui/tone";
import { badges, nearestBadge, progressText, type BadgeProgress } from "../domain/badge";
import type { Award } from "../server/badges";
import { BadgeArt, HOLE } from "./badge-art";
import { BadgeCase } from "./badge-case";

export function BadgesView({ awards, progress }: { awards: readonly Award[]; progress: BadgeProgress }) {
  const earnedOn = new Map(awards.map((award) => [award.id, award.earnedOn]));
  const nearest = nearestBadge(new Set(earnedOn.keys()), progress);
  return (
    <div className={pageClass}>
      <BackLink href="/">Voltar ao Painel</BackLink>
      <Scene ball={false} className="p-6 pb-24 md:p-9 md:pb-28">
        <h1 className="text-lg font-semibold">Insígnias</h1>
        <p className="mt-4 text-[clamp(44px,6vw,80px)] leading-none font-semibold tracking-[-0.045em]">
          {awards.length} de {badges.length}
        </p>
        <p className="mt-3 min-h-7 text-lg text-tone">
          {awards.length === badges.length && "Você completou o estojo."}
          {nearest && `A mais perto é ${nearest.name}: ${progressText(nearest, progress[nearest.id])}.`}
        </p>
      </Scene>
      <div className="relative mx-2.5 -mt-16 mb-10 md:mx-8 md:-mt-18">
        <BadgeCase className="grid grid-cols-2 gap-x-2.5 gap-y-7 px-3 pt-6 pb-9 lg:grid-cols-4 lg:gap-y-9 lg:px-5 lg:pt-8 lg:pb-11">
          {badges.map((badge) => {
            const day = earnedOn.get(badge.id);
            const value = progress[badge.id];
            return (
              <li key={badge.id} className="flex flex-col items-center text-center">
                <BadgeArt id={badge.id} look={day ? "pin" : "hole"} className="size-26 lg:size-30" />
                <h2 className="mt-2.5 text-[17px] leading-tight font-semibold">{badge.name}</h2>
                <p className="mt-1 text-sm leading-snug text-balance text-[#d5e9e6]">{badge.how}</p>
                <p className="mt-1.5 text-sm font-semibold tabular-nums">
                  {day && <span className="sr-only">Conquistada em </span>}
                  {day ? formatDay(day) : progressText(badge, value)}
                </p>
                {!day && badge.goal > 1 && (
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-30 max-w-4/5 overflow-hidden rounded-full"
                    style={{ background: HOLE }}
                  >
                    <span
                      className="block h-full rounded-full"
                      style={{ background: GOLD, width: `${(value / badge.goal) * 100}%` }}
                    />
                  </span>
                )}
              </li>
            );
          })}
        </BadgeCase>
      </div>
    </div>
  );
}
