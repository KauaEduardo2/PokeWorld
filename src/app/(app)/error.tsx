"use client";

import { useEffect } from "react";
import { EmptyState, pageClass } from "@/shared/ui/page";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className={pageClass}>
      <EmptyState title="Não deu para abrir esta tela">
        <p>Tente de novo. Se continuar, recarregue a página.</p>
        <button type="button" onClick={retry} className="btn-primary">
          Tentar de novo
        </button>
      </EmptyState>
    </div>
  );
}
