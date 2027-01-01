"use client";

import { useState } from "react";
import { PokeBall } from "@/shared/ui/poke-ball";
import { formAt, progressRatio, progressText, type Mascot } from "../domain/mascot";
import { GrownMascot } from "./mascot-art";
import { PartnerDialog } from "./partner-dialog";
import { PartnerPicker } from "./partner-picker";
import { partnerTone, useDelivered } from "./use-partner";

type PartnerButtonProps = {
  mascot: Mascot | null;
  /** Onde o botão aparece. As janelas ficam fora disto: mudar o tamanho da tela não pode sumir com uma aberta. */
  place: string;
  className: string;
  children: React.ReactNode;
};

/** O botão do parceiro e as janelas que ele abre. É o mesmo botão antes e depois da escolha, para o foco ter aonde voltar. */
function PartnerButton({ mascot, place, className, children }: PartnerButtonProps) {
  const [open, setOpen] = useState<"progress" | "picker" | null>(null);
  const close = () => setOpen(null);
  return (
    <>
      <div className={place}>
        <button
          type="button"
          aria-haspopup="dialog"
          style={mascot ? partnerTone(mascot.id) : undefined}
          className={className}
          onClick={() => setOpen(mascot ? "progress" : "picker")}
        >
          {children}
        </button>
      </div>
      {open === "progress" && mascot && (
        <PartnerDialog mascot={mascot} onChange={() => setOpen("picker")} onClose={close} />
      )}
      {open === "picker" && <PartnerPicker mascot={mascot} onClose={close} />}
    </>
  );
}

/** No canto de baixo do menu, no computador. Fica logo depois do canto que uma página pode ocupar: ocupado, o parceiro sai. */
export function MenuPartner({ mascot }: { mascot: Mascot | null }) {
  const delivered = useDelivered();
  return (
    <PartnerButton
      mascot={mascot}
      place="hidden md:tall:block md:tall:peer-[:not(:empty)]:hidden"
      className={`group cursor-pointer ${mascot ? "block rounded-3xl" : "mb-1 flex min-h-15 w-full items-center gap-2.5 rounded-[20px] bg-sky px-3 text-left text-sm leading-tight font-semibold"}`}
    >
      {mascot ? (
        <span className="block transition-transform duration-300 group-hover:-translate-y-2 group-hover:rotate-3">
          <GrownMascot mascot={mascot} size={124} />
          <span className="sr-only">{`Seu parceiro: ${formAt(mascot.id, mascot.stage).name}. ${progressText(mascot, delivered)}`}</span>
        </span>
      ) : (
        <>
          <PokeBall className="size-8 shrink-0 transition-[rotate] duration-300 group-hover:-rotate-20" />
          Escolha seu parceiro
        </>
      )}
    </PartnerButton>
  );
}

/** Faixa do Painel, onde o canto do menu não aparece: no celular e em janela baixa. */
export function DashboardPartner({ mascot }: { mascot: Mascot | null }) {
  const delivered = useDelivered();
  const ratio = mascot && progressRatio(mascot, delivered);
  return (
    <PartnerButton
      mascot={mascot}
      place="mb-6 md:mx-8 md:tall:hidden"
      className="grid min-h-26 w-full cursor-pointer grid-cols-[104px_minmax(0,1fr)] items-center gap-3.5 rounded-[28px] bg-linear-to-b from-sky from-62% to-hill to-62% py-3 pr-4 pl-3 text-left md:max-w-xl"
    >
      <span aria-hidden="true" className="-mt-6 flex h-26 items-end justify-center">
        {mascot ? <GrownMascot mascot={mascot} size={104} /> : <PokeBall className="mb-3 size-14" />}
      </span>
      <span>
        <span className="block text-lg leading-tight font-semibold tracking-tight">
          {mascot && <span className="sr-only">Seu parceiro: </span>}
          {mascot ? formAt(mascot.id, mascot.stage).name : "Escolha seu parceiro"}
        </span>
        <span className="mt-0.5 block text-[15px] leading-snug text-tone">
          {mascot ? progressText(mascot, delivered) : "Ele evolui conforme você entrega decks."}
        </span>
        {ratio !== null && (
          <span aria-hidden="true" className="mt-2 block h-[7px] overflow-hidden rounded-full bg-white/75">
            <span className="block h-full rounded-full bg-tone" style={{ width: `${ratio * 100}%` }} />
          </span>
        )}
      </span>
    </PartnerButton>
  );
}
