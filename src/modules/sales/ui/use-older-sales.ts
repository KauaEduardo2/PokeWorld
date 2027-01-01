import { useEffect, useState } from "react";
import { send, useWorkspace } from "@/modules/workspace/store";
import type { Sale } from "../domain/sale";
import { listOlderSalesAction } from "../server/actions";

/**
 * As vendas antigas, buscadas só quando a lista pede. `loading` continua até elas chegarem: um total parcial pareceria certo.
 * Carregadas uma vez, são buscadas de novo quando a página recebe dados mais novos.
 */
export function useOlderSales(wanted: boolean) {
  const { sales: recent, older, currentOf, loadedAt } = useWorkspace();
  const [loaded, setLoaded] = useState<readonly Sale[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const needed = wanted && older.total > 0;

  useEffect(() => {
    if (!needed) return;
    let current = true;
    void send(listOlderSalesAction()).then((result) => {
      if (!current) return;
      setError(result.ok ? null : result.error);
      if (result.ok) setLoaded(result.value);
    });
    return () => {
      current = false;
    };
  }, [needed, loadedAt, attempt]);

  // Uma venda encerrada em outra aba enquanto estas chegavam pode estar nas duas listas.
  const known = new Set(recent.map(({ id }) => id));
  return {
    sales: needed && loaded ? currentOf(loaded).filter(({ id }) => !known.has(id)) : [],
    loading: needed && !loaded && !error,
    error: needed && !loaded ? error : null,
    retry() {
      setError(null);
      setAttempt((count) => count + 1);
    },
  };
}
