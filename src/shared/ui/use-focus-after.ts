import { useEffect, useState } from "react";

/**
 * Leva o foco depois que a tela já mudou, e não em um momento estimado: quem chama pode estar abrindo, fechando ou
 * tirando da página o que tinha o foco. Vale a partir da próxima atualização da tela.
 */
export function useFocusAfter() {
  const [request, setRequest] = useState<{ focus: () => void } | null>(null);
  useEffect(() => request?.focus(), [request]);
  return (focus: () => void) => setRequest({ focus });
}
