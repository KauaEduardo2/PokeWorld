import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { OwnCost } from "@/modules/catalog/domain/card";
import { countCopies } from "@/modules/decks/domain/deck";
import type { Balance } from "@/modules/stock/domain/stock";
import { send, useWorkspace } from "@/modules/workspace/store";
import { countCards } from "@/shared/text";
import type { Draft, DraftLine, PurchasedCard } from "../domain/purchase";
import { registerPurchaseAction, undoPurchaseAction } from "../server/actions";

type Saved = { balances: Balance[]; costs: OwnCost[]; savedAt: number };
type Notice = { title: string; text: string };

const keptText = (count: number) =>
  count === 1 ? "1 custo que você mudou depois foi mantido." : `${count} custos que você mudou depois foram mantidos.`;

/** As cartas marcadas como compradas, do primeiro clique até a compra ser registrada, e a volta de uma compra. */
export function usePurchase({
  keepStock,
  onSaved,
}: {
  keepStock: (balances: readonly Balance[], savedAt: number) => void;
  onSaved: () => void;
}) {
  const { cardIndex, keepCosts } = useWorkspace();
  const router = useRouter();
  const [chosen, setChosen] = useState<Draft>(new Map());
  // O catálogo pode ser recarregado com a página aberta e já não ter uma carta marcada.
  const draft: Draft = useMemo(
    () => new Map([...chosen].filter(([cardId]) => cardIndex.has(cardId))),
    [chosen, cardIndex],
  );
  /** Vale até a compra ser registrada ou descartada: repetir depois de uma falha é a mesma compra. */
  const key = useRef<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  function clear() {
    setChosen(new Map());
    key.current = null;
  }

  /** `null` desmarca a carta. */
  function change(cardId: string, line: DraftLine | null) {
    setNotice(null);
    const changed = new Map(draft);
    if (line) changed.set(cardId, line);
    else changed.delete(cardId);
    // Sem nenhuma marcada, a próxima será outra compra.
    if (changed.size === 0) clear();
    else setChosen(changed);
  }

  function finish({ balances, costs, savedAt }: Saved, done: Notice) {
    keepStock(balances, savedAt);
    keepCosts(costs, savedAt);
    router.refresh(); // o "voltar" do navegador reabre os dados carregados: que já tenham esta compra
    setNotice(done);
    onSaved();
  }

  /** Devolve o motivo quando não consegue. */
  async function register(cards: PurchasedCard[], shippingCents: number) {
    key.current ??= crypto.randomUUID();
    const result = await send(registerPurchaseAction({ key: key.current, cards, shippingCents }));
    if (!result.ok) {
      // A gravação pode ter valido mesmo sem resposta: só o servidor sabe quanto há.
      router.refresh();
      return result.error;
    }
    clear();
    const count = countCopies(cards);
    finish(result.value, {
      title: `Compra ${result.value.number} registrada.`,
      text: `${countCards(count)} ${count === 1 ? "entrou" : "entraram"} no estoque.`,
    });
    return null;
  }

  /** Devolve o motivo quando não consegue. */
  async function undo(number: number) {
    const result = await send(undoPurchaseAction(number));
    if (!result.ok) {
      router.refresh();
      return result.error;
    }
    const { keptCosts } = result.value;
    finish(result.value, {
      title: `Compra ${number} desfeita.`,
      text:
        keptCosts === 0
          ? "O estoque e os custos voltaram ao que eram."
          : `O estoque voltou ao que era. ${keptText(keptCosts)}`,
    });
    return null;
  }

  return { draft, notice, change, clear, register, undo };
}
