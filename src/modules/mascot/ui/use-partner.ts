import { useWorkspace } from "@/modules/workspace/store";
import { isDelivered } from "@/modules/sales/domain/sale";
import { toneOf, toneStyle } from "@/shared/ui/tone";
import { energyTypeOf, type PartnerId } from "../domain/mascot";

/** Cores do trecho da tela onde ele aparece. */
export const partnerTone = (id: PartnerId) => toneStyle(toneOf({ energyType: energyTypeOf(id) }));

/** Decks entregues, já com a entrega que acabou de ser gravada nesta tela. */
export function useDelivered() {
  const { sales, older } = useWorkspace();
  return sales.filter(isDelivered).length + older.delivered;
}
