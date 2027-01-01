"use client";

import { useState } from "react";

/** Mostra a lista em partes. Use uma `key` com os filtros para recomeçar quando eles mudarem. */
export function ShowMore<Item>({
  items,
  step,
  children,
}: {
  items: readonly Item[];
  step: number;
  children: (visible: readonly Item[]) => React.ReactNode;
}) {
  const [limit, setLimit] = useState(step);
  return (
    <>
      {children(items.slice(0, limit))}
      {items.length > limit && (
        <div className="mt-8 text-center">
          <button type="button" className="btn-secondary" onClick={() => setLimit((current) => current + step)}>
            Mostrar mais {Math.min(step, items.length - limit)}
          </button>
        </div>
      )}
    </>
  );
}
