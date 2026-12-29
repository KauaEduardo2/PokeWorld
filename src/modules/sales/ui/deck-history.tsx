"use client";

import { useExample } from "@/modules/example/store";
import { ShowMore } from "@/shared/ui/show-more";
import { newestFirst } from "../domain/sale";
import { SalesTable } from "./sales-table";

export function DeckHistory({ slug }: { slug: string }) {
  const history = useExample().sales.filter((sale) => sale.deckSlug === slug).toSorted(newestFirst);
  if (history.length === 0) return <p className="text-ink-soft">Este deck ainda não foi vendido.</p>;
  return (
    <ShowMore items={history} step={8}>
      {(visible) => <SalesTable sales={visible} />}
    </ShowMore>
  );
}
