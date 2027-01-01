import { Dialog } from "@/shared/ui/dialog";
import { Scene } from "@/shared/ui/scene";
import { deliveriesFor, formAt, progressText, stages, type Mascot } from "../domain/mascot";
import { GrownMascot, MascotArt } from "./mascot-art";
import styles from "./partner-dialog.module.css";
import { partnerTone, useDelivered } from "./use-partner";

/** O que cada passo da linha diz: o nome do que já chegou, o marco do que falta. */
function stepText({ id, stage }: Mascot, step: (typeof stages)[number]) {
  const milestone = step === 1 ? "Começo" : `${deliveriesFor[step]} entregas`;
  if (step <= stage) return [formAt(id, step).name, milestone];
  return [milestone, step === 3 ? "Forma final" : "Próxima forma"];
}

/** O parceiro de perto: forma atual, quanto falta e a troca. */
export function PartnerDialog({
  mascot,
  onChange,
  onClose,
}: {
  mascot: Mascot;
  onChange: () => void;
  onClose: () => void;
}) {
  const delivered = useDelivered();
  const form = formAt(mascot.id, mascot.stage);
  return (
    <Dialog label={`Seu parceiro: ${form.name}`} onClose={onClose} size="narrow">
      <div style={partnerTone(mascot.id)} className="p-3 pb-6">
        <Scene ball={false} className="grid h-72 items-end justify-center pb-4">
          <GrownMascot mascot={mascot} size={256} />
        </Scene>
        <div className="px-3 pt-5">
          <h2 className="text-[27px] leading-tight font-semibold tracking-tight">{form.name}</h2>
          <p className="mt-1 text-[17px] text-ink-soft">{progressText(mascot, delivered)}</p>
          <ol className={styles.line}>
            {stages.map((step) => {
              const reached = step <= mascot.stage;
              const [title, detail] = stepText(mascot, step);
              return (
                <li key={step} className={reached ? styles.reached : ""}>
                  <MascotArt
                    form={formAt(mascot.id, step)}
                    size={76}
                    look={reached ? "color" : "hidden"}
                    className="mx-auto size-19"
                  />
                  <span className={styles.dot} aria-hidden="true" />
                  <span className="block font-semibold text-ink">{title}</span>
                  {detail}
                </li>
              );
            })}
          </ol>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="btn-primary min-h-12" onClick={onClose}>
              Fechar
            </button>
            <button type="button" className="btn-secondary min-h-12" onClick={onChange}>
              Trocar parceiro
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
