import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { send } from "@/modules/workspace/store";
import { Dialog } from "@/shared/ui/dialog";
import { Scene } from "@/shared/ui/scene";
import { deliveriesFor, formAt, partnerIds, stageAt, stages, type Mascot } from "../domain/mascot";
import { chooseMascotAction } from "../server/actions";
import { growth, MascotArt } from "./mascot-art";
import styles from "./partner-picker.module.css";
import { partnerTone, useDelivered } from "./use-partner";

/** Escolha e troca do parceiro. As formas que faltam aparecem só em silhueta. */
export function PartnerPicker({ mascot, onClose }: { mascot: Mascot | null; onClose: () => void }) {
  const router = useRouter();
  const delivered = useDelivered();
  const [chosen, setChosen] = useState(mascot?.id ?? partnerIds[0]!);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const current = useRef<HTMLInputElement>(null);
  const stage = mascot?.stage ?? stageAt(delivered);
  const form = formAt(chosen, stage);
  const title = mascot ? "Trocar parceiro" : "Escolha seu parceiro";

  // A janela abre com o foco no primeiro da lista; ele precisa estar no que já está marcado.
  useEffect(() => current.current?.focus({ preventScroll: true }), []);

  function save() {
    if (saving) return;
    if (chosen === mascot?.id) return onClose();
    setError(null);
    startSaving(async () => {
      const result = await send(chooseMascotAction(chosen));
      if (!result.ok) return setError(result.error);
      // A janela só fecha com o escolhido já no menu.
      startSaving(() => {
        router.refresh();
        onClose();
      });
    });
  }

  /** Já enviado, não há o que cancelar: a janela espera a resposta. */
  const close = () => !saving && onClose();

  return (
    <Dialog label={title} onClose={close} size="wide">
      <div style={partnerTone(chosen)} className={styles.layout}>
        <Scene ball={false} className={styles.scene}>
          <h2 className="absolute top-5 left-6 text-[22px] font-semibold tracking-tight">{title}</h2>
          <div className={styles.stage}>
            {/* A chave refaz a entrada a cada Pokémon. */}
            <div
              key={chosen}
              className={`${styles.current} ${stage === 3 ? styles.final : ""}`}
              style={{ "--grow": growth[stage] } as React.CSSProperties}
            >
              <MascotArt form={form} size={250} className="aspect-square w-full" />
            </div>
            <ul className={styles.next}>
              {stages
                .filter((step) => step > stage)
                .map((step) => (
                  <li key={step}>
                    <MascotArt form={formAt(chosen, step)} size={92} look="hidden" className="mx-auto size-21" />
                    <span className="sr-only">Próxima forma com </span>
                    {deliveriesFor[step]} entregas
                  </li>
                ))}
            </ul>
          </div>
        </Scene>
        <div className="px-4 pt-4 pb-5 md:p-6">
          <p className="text-[17px] leading-snug">
            {mascot
              ? "O progresso é das suas entregas: trocar não perde nada."
              : `Ele evolui com ${deliveriesFor[2]} e com ${deliveriesFor[3]} decks entregues. Dá para trocar quando quiser.`}
          </p>
          <fieldset className="mt-3.5 grid grid-cols-4 gap-1.5 max-[359px]:-mx-1.5 max-[359px]:gap-1 md:gap-2">
            <legend className="sr-only">Pokémon</legend>
            {partnerIds.map((id) => (
              <label key={id} className={styles.option}>
                <input
                  ref={id === chosen ? current : undefined}
                  type="radio"
                  name="partner"
                  value={id}
                  checked={id === chosen}
                  onChange={() => !saving && setChosen(id)}
                />
                <MascotArt form={formAt(id, 1)} size={76} className="mx-auto mb-1 h-17 w-full md:h-19" />
                {formAt(id, 1).name}
              </label>
            ))}
          </fieldset>
          {error && (
            <p role="alert" className="panel-danger mt-3">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-12" aria-disabled={saving} onClick={save}>
              {saving ? "Salvando" : `${chosen === mascot?.id ? "Manter" : "Escolher"} ${form.name}`}
            </button>
            <button type="button" className="btn-secondary min-h-12" aria-disabled={saving} onClick={close}>
              {mascot ? "Cancelar" : "Agora não"}
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
