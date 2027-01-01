"use client";

import Link from "next/link";
import { useEffect } from "react";
import { EmptyState, pageClass } from "@/shared/ui/page";

/** A venda usa uma carta que entrou no catálogo depois que esta aba abriu: só a página inteira a traz. */
export function ReloadPage() {
  useEffect(() => window.location.reload(), []);
  return null;
}

export function SaleNotFound() {
  return (
    <div className={pageClass}>
      <EmptyState title="Esta venda não existe ou não pode ser editada">
        <Link href="/vendas" className="btn-secondary">
          Ver todas as vendas
        </Link>
      </EmptyState>
    </div>
  );
}
